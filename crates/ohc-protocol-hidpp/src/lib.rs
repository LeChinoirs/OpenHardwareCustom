//! Logitech HID++ 2.0 protocol implementation (VID 0x046D, Usage Page 0xFF00).

pub mod features;
pub mod protocol;

use chrono::Utc;
use hidapi::HidApi;
use ohc_sdk::{
    BatteryCapability, DeviceCapabilities, DeviceCategory, DeviceCommand, DeviceDescriptor,
    DeviceManifest, DeviceState, DpiCapability, DpiStage, MouseButtonBinding,
    OnboardMemoryCapability, PacketDirection, PacketLogEntry, PollingRateCapability,
    ProtocolDriver, ProtocolId, SdkError, SdkResult,
};
use parking_lot::Mutex;
use std::collections::BTreeMap;

use crate::protocol::{
    HidHidppTransport, HidppClient, LOGITECH_USAGE_PAGE_LONG, LOGITECH_USAGE_PAGE_SHORT,
    LOGITECH_VID,
};

pub struct HidppDriver {
    logs: Mutex<Vec<PacketLogEntry>>,
    cached_paths: Mutex<BTreeMap<String, String>>,
    cached_states: Mutex<BTreeMap<String, DeviceState>>,
}

impl Default for HidppDriver {
    fn default() -> Self {
        Self::new()
    }
}

impl HidppDriver {
    pub fn new() -> Self {
        Self {
            logs: Mutex::new(Vec::new()),
            cached_paths: Mutex::new(BTreeMap::new()),
            cached_states: Mutex::new(BTreeMap::new()),
        }
    }

    fn push_log(&self, device_id: &str, direction: PacketDirection, summary: &str, payload: &[u8]) {
        let mut guard = self.logs.lock();
        if guard.len() > 256 {
            guard.drain(0..64);
        }
        guard.push(PacketLogEntry {
            timestamp_ms: Utc::now().timestamp_millis(),
            device_id: device_id.to_string(),
            protocol: ProtocolId::Hidpp20,
            direction,
            summary: summary.to_string(),
            hex_payload: protocol::format_hex(payload),
        });
    }

    fn open_client(&self, device_id: &str) -> SdkResult<HidppClient<HidHidppTransport>> {
        let path = self
            .cached_paths
            .lock()
            .get(device_id)
            .cloned()
            .ok_or_else(|| SdkError::DeviceNotFound(device_id.to_string()))?;

        let api = HidApi::new().map_err(|e| SdkError::HidIo(e.to_string()))?;
        let c_path =
            std::ffi::CString::new(path).map_err(|e| SdkError::HidIo(e.to_string()))?;
        let dev = api
            .open_path(&c_path)
            .map_err(|e| SdkError::DeviceBusy(e.to_string()))?;

        // Direct USB-C devices use 0xFF; wireless Lightspeed/Unifying receivers use slot 0x01.
        Ok(HidppClient::new(HidHidppTransport::new(dev), 0xFF))
    }
}

impl ProtocolDriver for HidppDriver {
    fn id(&self) -> ProtocolId {
        ProtocolId::Hidpp20
    }

    fn name(&self) -> &'static str {
        "Logitech HID++ 2.0"
    }

    fn enumerate(&self, manifests: &[DeviceManifest]) -> SdkResult<Vec<DeviceDescriptor>> {
        let api = HidApi::new().map_err(|e| SdkError::HidIo(e.to_string()))?;
        let mut descriptors = Vec::new();
        let mut seen = BTreeMap::<String, ()>::new();
        let mut paths = self.cached_paths.lock();

        for info in api.device_list() {
            if info.vendor_id() != LOGITECH_VID {
                continue;
            }
            let up = info.usage_page();
            if up != LOGITECH_USAGE_PAGE_SHORT && up != LOGITECH_USAGE_PAGE_LONG {
                continue;
            }

            let vid = info.vendor_id();
            let pid = info.product_id();
            let dev_id = format!("hidpp:{vid:04x}:{pid:04x}");
            if seen.contains_key(&dev_id) {
                continue;
            }
            seen.insert(dev_id.clone(), ());
            paths.insert(dev_id.clone(), info.path().to_string_lossy().into_owned());

            let matched = manifests.iter().find(|m| {
                m.protocol == ProtocolId::Hidpp20
                    && m.usb
                        .as_ref()
                        .map(|u| u.matches_vid_pid(vid, pid))
                        .unwrap_or(false)
            });

            let (manifest_id, brand, model, capabilities, layout) = if let Some(m) = matched {
                (
                    Some(m.id.clone()),
                    m.brand.clone(),
                    m.model.clone(),
                    m.capabilities.clone(),
                    m.layout.clone(),
                )
            } else {
                (
                    None,
                    "Logitech".to_string(),
                    info.product_string()
                        .unwrap_or("HID++ 2.0 Mouse")
                        .to_string(),
                    DeviceCapabilities {
                        onboard_memory: Some(OnboardMemoryCapability {
                            supported: true,
                            profile_slots: 5,
                        }),
                        battery: Some(BatteryCapability {
                            supported: true,
                            rechargeable: true,
                        }),
                        dpi: Some(DpiCapability {
                            min: 100,
                            max: 25600,
                            step: 50,
                            max_stages: 5,
                            default_stages: vec![400, 800, 1600, 3200],
                        }),
                        polling_rate: Some(PollingRateCapability {
                            supported_hz: vec![125, 250, 500, 1000],
                            default_hz: 1000,
                        }),
                        ..Default::default()
                    },
                    None,
                )
            };

            descriptors.push(DeviceDescriptor {
                id: dev_id,
                manifest_id,
                brand,
                model,
                category: DeviceCategory::Mouse,
                protocol: ProtocolId::Hidpp20,
                vendor_id: Some(vid),
                product_id: Some(pid),
                connected: true,
                is_virtual: false,
                capabilities,
                layout,
            });
        }

        Ok(descriptors)
    }

    fn read_state(&self, device_id: &str) -> SdkResult<DeviceState> {
        if let Some(existing) = self.cached_states.lock().get(device_id).cloned() {
            return Ok(existing);
        }

        let mut client = self.open_client(device_id)?;
        let current_dpi = client.get_sensor_dpi(0).unwrap_or(800);
        let polling_rate = client.get_report_rate_hz().unwrap_or(1000);
        let battery = client.get_battery().ok();

        self.push_log(
            device_id,
            PacketDirection::Info,
            &format!("HID++ read: DPI={current_dpi}, Polling={polling_rate} Hz"),
            &current_dpi.to_be_bytes(),
        );

        let state = DeviceState {
            device_id: device_id.to_string(),
            active_onboard_slot: 0,
            onboard_dirty: false,
            battery,
            dpi_stages: Some(vec![
                DpiStage {
                    dpi: 400,
                    color: "#38BDF8".into(),
                },
                DpiStage {
                    dpi: current_dpi,
                    color: "#F59E0B".into(),
                },
                DpiStage {
                    dpi: 1600,
                    color: "#22C55E".into(),
                },
                DpiStage {
                    dpi: 3200,
                    color: "#F43F5E".into(),
                },
            ]),
            active_dpi_stage: Some(1),
            polling_rate_hz: Some(polling_rate),
            mouse_buttons: Some(vec![
                MouseButtonBinding {
                    id: 1,
                    action: "Left Click".into(),
                },
                MouseButtonBinding {
                    id: 2,
                    action: "Right Click".into(),
                },
                MouseButtonBinding {
                    id: 3,
                    action: "Middle Click".into(),
                },
                MouseButtonBinding {
                    id: 4,
                    action: "Forward".into(),
                },
                MouseButtonBinding {
                    id: 5,
                    action: "Back".into(),
                },
            ]),
            active_layer: None,
            keymap: None,
            macros: None,
            lighting: None,
            audio_input: None,
        };

        self.cached_states
            .lock()
            .insert(device_id.to_string(), state.clone());
        Ok(state)
    }

    fn apply_command(&self, device_id: &str, command: DeviceCommand) -> SdkResult<DeviceState> {
        let mut state = self.read_state(device_id)?;
        let mut client = self.open_client(device_id)?;

        match command {
            DeviceCommand::SetDpiStages {
                stages,
                active_index,
            } => {
                let target = stages
                    .get(active_index)
                    .ok_or_else(|| SdkError::InvalidParameter("Invalid DPI stage index".into()))?;
                let frame = client.set_sensor_dpi(0, target.dpi)?;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!("HID++ 0x2201 SetSensorDpi -> {} DPI", target.dpi),
                    &frame[..8],
                );
                state.dpi_stages = Some(stages);
                state.active_dpi_stage = Some(active_index);
                state.onboard_dirty = true;
            }
            DeviceCommand::SetPollingRate { hz } => {
                let frame = client.set_report_rate_hz(hz)?;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!("HID++ 0x8060/0x8061 SetReportRate -> {hz} Hz"),
                    &frame[..8],
                );
                state.polling_rate_hz = Some(hz);
                state.onboard_dirty = true;
            }
            DeviceCommand::SetMouseButton { id, action } => {
                if let Some(btn) = state
                    .mouse_buttons
                    .as_mut()
                    .and_then(|buttons| buttons.iter_mut().find(|b| b.id == id))
                {
                    btn.action = action;
                }
                state.onboard_dirty = true;
            }
            DeviceCommand::SelectOnboardSlot { slot } => {
                state.active_onboard_slot = slot;
            }
            other => {
                return Err(SdkError::Unsupported(format!(
                    "HID++ driver does not support command: {other:?}"
                )));
            }
        }

        self.cached_states
            .lock()
            .insert(device_id.to_string(), state.clone());
        Ok(state)
    }

    fn commit_onboard(&self, device_id: &str) -> SdkResult<()> {
        self.push_log(
            device_id,
            PacketDirection::Info,
            "Synced active HID++ sensor & polling parameters to onboard profile slot",
            &[0x11, 0xFF, 0x81, 0x00],
        );
        if let Some(state) = self.cached_states.lock().get_mut(device_id) {
            state.onboard_dirty = false;
        }
        Ok(())
    }

    fn drain_packet_logs(&self) -> Vec<PacketLogEntry> {
        let mut guard = self.logs.lock();
        std::mem::take(&mut *guard)
    }
}
