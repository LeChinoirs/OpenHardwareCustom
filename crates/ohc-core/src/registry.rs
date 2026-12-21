//! Unified hardware manager coordinating manifests, protocol drivers, Demo Mode, and packet logs.

use ohc_audio_wasapi::WasapiDriver;
use ohc_driver_virtual::VirtualDriver;
use ohc_protocol_hidpp::HidppDriver;
use ohc_protocol_via::ViaDriver;
use ohc_sdk::{
    DeviceCommand, DeviceDescriptor, DeviceManifest, DeviceState, PacketLogEntry, ProtocolDriver,
    ProtocolId, SdkError, SdkResult,
};
use parking_lot::Mutex;
use std::collections::{BTreeMap, BTreeSet};

use crate::hid_discovery;

/// Built-in hardware manifests embedded at compile time from `devices/`.
const EMBEDDED_MANIFESTS: &[&str] = &[
    include_str!("../../../devices/keychron/q1-pro.json"),
    include_str!("../../../devices/logitech/g-pro-x-superlight-2.json"),
    include_str!("../../../devices/logitech/g502-x-plus.json"),
    include_str!("../../../devices/shure/mv7-plus.json"),
    include_str!("../../../devices/elgato/wave-3.json"),
    include_str!("../../../devices/virtual/bench-75-keyboard.json"),
    include_str!("../../../devices/virtual/bench-m1-mouse.json"),
    include_str!("../../../devices/virtual/bench-cast-mic.json"),
];

pub struct HardwareManager {
    manifests: Vec<DeviceManifest>,
    drivers: Vec<Box<dyn ProtocolDriver>>,
    device_protocol_map: Mutex<BTreeMap<String, ProtocolId>>,
    descriptors_cache: Mutex<BTreeMap<String, DeviceDescriptor>>,
    packet_history: Mutex<Vec<PacketLogEntry>>,
    demo_mode: Mutex<bool>,
}

impl Default for HardwareManager {
    fn default() -> Self {
        Self::new()
    }
}

impl HardwareManager {
    pub fn new() -> Self {
        let mut manifests = Vec::new();
        for raw in EMBEDDED_MANIFESTS {
            if let Ok(parsed) = serde_json::from_str::<DeviceManifest>(raw) {
                manifests.push(parsed);
            }
        }

        let drivers: Vec<Box<dyn ProtocolDriver>> = vec![
            Box::new(ViaDriver::new()),
            Box::new(HidppDriver::new()),
            Box::new(WasapiDriver::new()),
            Box::new(VirtualDriver::new()),
        ];

        Self {
            manifests,
            drivers,
            device_protocol_map: Mutex::new(BTreeMap::new()),
            descriptors_cache: Mutex::new(BTreeMap::new()),
            packet_history: Mutex::new(Vec::new()),
            demo_mode: Mutex::new(true),
        }
    }

    pub fn set_demo_mode(&self, enabled: bool) {
        *self.demo_mode.lock() = enabled;
    }

    pub fn is_demo_mode(&self) -> bool {
        *self.demo_mode.lock()
    }

    pub fn manifests(&self) -> &[DeviceManifest] {
        &self.manifests
    }

    fn driver_for(&self, protocol: ProtocolId) -> SdkResult<&dyn ProtocolDriver> {
        self.drivers
            .iter()
            .find(|d| d.id() == protocol)
            .map(|d| d.as_ref())
            .ok_or_else(|| SdkError::Unsupported(format!("No driver registered for {protocol:?}")))
    }

    fn collect_logs(&self) {
        let mut history = self.packet_history.lock();
        for drv in &self.drivers {
            history.extend(drv.drain_packet_logs());
        }
        if history.len() > 500 {
            let drain_count = history.len() - 500;
            history.drain(0..drain_count);
        }
    }

    pub fn list_devices(&self) -> SdkResult<Vec<DeviceDescriptor>> {
        let include_demo = *self.demo_mode.lock();
        let mut all = Vec::new();
        let mut claimed_vid_pids = BTreeSet::new();

        for drv in &self.drivers {
            if drv.id() == ProtocolId::Virtual && !include_demo {
                continue;
            }
            match drv.enumerate(&self.manifests) {
                Ok(devices) => {
                    for dev in devices {
                        if !dev.is_virtual {
                            if let (Some(v), Some(p)) = (dev.vendor_id, dev.product_id) {
                                claimed_vid_pids.insert((v, p));
                            }
                        }
                        all.push(dev);
                    }
                }
                Err(err) => {
                    tracing::warn!("Driver {} enumeration error: {err}", drv.name());
                }
            }
        }

        if let Ok(generic) = hid_discovery::discover_unclaimed_hid(&claimed_vid_pids) {
            all.extend(generic);
        }

        let mut proto_map = self.device_protocol_map.lock();
        let mut desc_cache = self.descriptors_cache.lock();
        proto_map.clear();
        desc_cache.clear();
        for dev in &all {
            proto_map.insert(dev.id.clone(), dev.protocol);
            desc_cache.insert(dev.id.clone(), dev.clone());
        }

        self.collect_logs();
        Ok(all)
    }

    pub fn read_device_state(&self, device_id: &str) -> SdkResult<DeviceState> {
        let protocol = self
            .device_protocol_map
            .lock()
            .get(device_id)
            .copied()
            .ok_or_else(|| SdkError::DeviceNotFound(device_id.to_string()))?;

        if protocol == ProtocolId::GenericHid {
            return Ok(DeviceState {
                device_id: device_id.to_string(),
                active_onboard_slot: 0,
                onboard_dirty: false,
                battery: None,
                dpi_stages: None,
                active_dpi_stage: None,
                polling_rate_hz: None,
                mouse_buttons: None,
                active_layer: None,
                keymap: None,
                macros: None,
                lighting: None,
                audio_input: None,
            });
        }

        let state = self.driver_for(protocol)?.read_state(device_id)?;
        self.collect_logs();
        Ok(state)
    }

    pub fn apply_command(
        &self,
        device_id: &str,
        command: DeviceCommand,
    ) -> SdkResult<DeviceState> {
        let protocol = self
            .device_protocol_map
            .lock()
            .get(device_id)
            .copied()
            .ok_or_else(|| SdkError::DeviceNotFound(device_id.to_string()))?;

        let state = self
            .driver_for(protocol)?
            .apply_command(device_id, command)?;
        self.collect_logs();
        Ok(state)
    }

    pub fn commit_onboard(&self, device_id: &str) -> SdkResult<()> {
        let protocol = self
            .device_protocol_map
            .lock()
            .get(device_id)
            .copied()
            .ok_or_else(|| SdkError::DeviceNotFound(device_id.to_string()))?;

        self.driver_for(protocol)?.commit_onboard(device_id)?;
        self.collect_logs();
        Ok(())
    }

    pub fn read_audio_peak(&self, device_id: &str) -> SdkResult<Option<f32>> {
        let protocol = self
            .device_protocol_map
            .lock()
            .get(device_id)
            .copied()
            .ok_or_else(|| SdkError::DeviceNotFound(device_id.to_string()))?;

        self.driver_for(protocol)?.read_audio_peak(device_id)
    }

    pub fn generate_starter_manifest(&self, device_id: &str) -> SdkResult<String> {
        let desc = self
            .descriptors_cache
            .lock()
            .get(device_id)
            .cloned()
            .ok_or_else(|| SdkError::DeviceNotFound(device_id.to_string()))?;
        hid_discovery::build_starter_manifest(&desc)
    }

    pub fn packet_logs(&self) -> Vec<PacketLogEntry> {
        self.collect_logs();
        self.packet_history.lock().clone()
    }

    pub fn clear_packet_logs(&self) {
        self.packet_history.lock().clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn loads_embedded_manifests_and_enumerates_virtual_devices() {
        let mgr = HardwareManager::new();
        assert!(mgr.manifests().len() >= 8);

        let devices = mgr.list_devices().unwrap();
        assert!(devices.iter().any(|d| d.id == "virtual:bench-75"));
        assert!(devices.iter().any(|d| d.id == "virtual:bench-m1"));
        assert!(devices.iter().any(|d| d.id == "virtual:bench-cast"));

        let updated = mgr
            .apply_command("virtual:bench-m1", DeviceCommand::SetPollingRate { hz: 4000 })
            .unwrap();
        assert_eq!(updated.polling_rate_hz, Some(4000));
        assert!(updated.onboard_dirty);

        mgr.commit_onboard("virtual:bench-m1").unwrap();
        let after = mgr.read_device_state("virtual:bench-m1").unwrap();
        assert!(!after.onboard_dirty);
    }
}
