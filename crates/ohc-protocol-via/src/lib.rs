//! QMK / VIA Raw HID protocol implementation (Usage Page 0xFF60, Usage 0x61).

pub mod keycodes;
pub mod protocol;

use chrono::Utc;
use hidapi::HidApi;
use ohc_sdk::{
    DeviceCapabilities, DeviceCategory, DeviceCommand, DeviceDescriptor, DeviceManifest,
    DeviceState, KeymapCapability, LightingCapability, LightingState, OnboardMemoryCapability,
    PacketDirection, PacketLogEntry, ProtocolDriver, ProtocolId, SdkError, SdkResult,
};
use parking_lot::Mutex;
use std::collections::BTreeMap;

use crate::keycodes::{keycode_to_name, name_to_keycode};
use crate::protocol::{HidViaTransport, ViaClient, VIA_USAGE, VIA_USAGE_PAGE};

pub struct ViaDriver {
    logs: Mutex<Vec<PacketLogEntry>>,
    cached_paths: Mutex<BTreeMap<String, String>>,
    cached_states: Mutex<BTreeMap<String, DeviceState>>,
}

impl Default for ViaDriver {
    fn default() -> Self {
        Self::new()
    }
}

impl ViaDriver {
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
            protocol: ProtocolId::Via,
            direction,
            summary: summary.to_string(),
            hex_payload: protocol::format_hex(payload),
        });
    }

    fn open_client(&self, device_id: &str) -> SdkResult<ViaClient<HidViaTransport>> {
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

        Ok(ViaClient::new(HidViaTransport::new(dev)))
    }
}

impl ProtocolDriver for ViaDriver {
    fn id(&self) -> ProtocolId {
        ProtocolId::Via
    }

    fn name(&self) -> &'static str {
        "QMK / VIA Raw HID"
    }

    fn enumerate(&self, manifests: &[DeviceManifest]) -> SdkResult<Vec<DeviceDescriptor>> {
        let api = HidApi::new().map_err(|e| SdkError::HidIo(e.to_string()))?;
        let mut descriptors = Vec::new();
        let mut paths = self.cached_paths.lock();

        for info in api.device_list() {
            if info.usage_page() != VIA_USAGE_PAGE || info.usage() != VIA_USAGE {
                continue;
            }

            let vid = info.vendor_id();
            let pid = info.product_id();
            let path_str = info.path().to_string_lossy().into_owned();
            let dev_id = format!("via:{vid:04x}:{pid:04x}");
            paths.insert(dev_id.clone(), path_str);

            let matched = manifests.iter().find(|m| {
                m.protocol == ProtocolId::Via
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
                    info.manufacturer_string()
                        .unwrap_or("QMK Compatible")
                        .to_string(),
                    info.product_string().unwrap_or("VIA Keyboard").to_string(),
                    DeviceCapabilities {
                        onboard_memory: Some(OnboardMemoryCapability {
                            supported: true,
                            profile_slots: 4,
                        }),
                        keymap: Some(KeymapCapability {
                            layers: 4,
                            rows: 6,
                            cols: 15,
                            supports_macros: true,
                            max_macro_slots: 16,
                        }),
                        lighting: Some(LightingCapability {
                            supported: true,
                            per_key: true,
                            zones: vec!["Key Matrix".into()],
                            effects: vec![
                                "Static".into(),
                                "Breathing".into(),
                                "Band Spiral".into(),
                                "Reactive".into(),
                                "Off".into(),
                            ],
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
                category: DeviceCategory::Keyboard,
                protocol: ProtocolId::Via,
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
        let version = client.get_protocol_version()?;
        let _layer_count = client.get_layer_count().unwrap_or(4);
        self.push_log(
            device_id,
            PacketDirection::Info,
            &format!("VIA protocol v{version} ready"),
            &version.to_be_bytes(),
        );

        let brightness = client.get_rgb_matrix_brightness().unwrap_or(180);
        let state = DeviceState {
            device_id: device_id.to_string(),
            active_onboard_slot: 0,
            onboard_dirty: false,
            battery: None,
            dpi_stages: None,
            active_dpi_stage: None,
            polling_rate_hz: None,
            mouse_buttons: None,
            active_layer: Some(0),
            keymap: Some(BTreeMap::new()),
            macros: Some(Vec::new()),
            lighting: Some(LightingState {
                enabled: brightness > 0,
                effect: "Static".into(),
                brightness: ((brightness as u16 * 100) / 255) as u8,
                speed: 50,
                primary_color: "#F59E0B".into(),
            }),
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
            DeviceCommand::SetKeyBinding {
                layer,
                row,
                col,
                keycode,
            } => {
                let raw_code = name_to_keycode(&keycode).ok_or_else(|| {
                    SdkError::InvalidParameter(format!("Unknown QMK keycode: {keycode}"))
                })?;
                let frame = client.set_keycode(layer, row, col, raw_code)?;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!(
                        "SetKey L{layer} ({row},{col}) -> {} (0x{raw_code:04X})",
                        keycode_to_name(raw_code)
                    ),
                    &frame[..8],
                );
                let map = state.keymap.get_or_insert_with(BTreeMap::new);
                map.insert(format!("{layer}:{row}:{col}"), keycode);
                state.onboard_dirty = false; // VIA writes keycodes directly to EEPROM
            }
            DeviceCommand::SetActiveLayer { layer } => {
                state.active_layer = Some(layer);
            }
            DeviceCommand::SetLighting { lighting } => {
                let raw_brightness = if lighting.enabled {
                    ((lighting.brightness as u16 * 255) / 100) as u8
                } else {
                    0
                };
                let frame = client.set_rgb_matrix_brightness(raw_brightness)?;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!("RGB Matrix brightness -> {raw_brightness}/255"),
                    &frame[..8],
                );
                state.lighting = Some(lighting);
                state.onboard_dirty = true;
            }
            DeviceCommand::SelectOnboardSlot { slot } => {
                state.active_onboard_slot = slot;
            }
            other => {
                return Err(SdkError::Unsupported(format!(
                    "VIA driver does not support command: {other:?}"
                )));
            }
        }

        self.cached_states
            .lock()
            .insert(device_id.to_string(), state.clone());
        Ok(state)
    }

    fn commit_onboard(&self, device_id: &str) -> SdkResult<()> {
        let mut client = self.open_client(device_id)?;
        let frame = client.save_rgb_matrix()?;
        self.push_log(
            device_id,
            PacketDirection::Tx,
            "Committed VIA custom RGB channel to EEPROM",
            &frame[..6],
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
