//! Virtual hardware driver powering Demo Mode and end-to-end tests without physical devices.

use chrono::Utc;
use ohc_sdk::{
    AudioInputState, BatteryState, ChargingStatus, DeviceCommand, DeviceDescriptor, DeviceManifest,
    DeviceState, DpiStage, LightingState, MacroSlot, MouseButtonBinding, PacketDirection,
    PacketLogEntry, ProtocolDriver, ProtocolId, SdkError, SdkResult,
};
use parking_lot::Mutex;
use std::collections::BTreeMap;

pub struct VirtualDriver {
    states: Mutex<BTreeMap<String, DeviceState>>,
    logs: Mutex<Vec<PacketLogEntry>>,
}

impl Default for VirtualDriver {
    fn default() -> Self {
        Self::new()
    }
}

impl VirtualDriver {
    pub fn new() -> Self {
        let mut states = BTreeMap::new();

        states.insert(
            "virtual:bench-75".into(),
            DeviceState {
                device_id: "virtual:bench-75".into(),
                active_onboard_slot: 0,
                onboard_dirty: false,
                battery: None,
                dpi_stages: None,
                active_dpi_stage: None,
                polling_rate_hz: None,
                mouse_buttons: None,
                active_layer: Some(0),
                keymap: Some(BTreeMap::from([
                    ("1:0:14".into(), "KC_MPLY".into()),
                    ("1:1:14".into(), "KC_VOLU".into()),
                    ("1:2:14".into(), "KC_VOLD".into()),
                ])),
                macros: Some(vec![
                    MacroSlot {
                        id: 0,
                        name: "Git Status".into(),
                        sequence: "git status{ENTER}".into(),
                    },
                    MacroSlot {
                        id: 1,
                        name: "Mute Discord".into(),
                        sequence: "{LCTL+LSFT+M}".into(),
                    },
                ]),
                lighting: Some(LightingState {
                    enabled: true,
                    effect: "Static".into(),
                    brightness: 78,
                    speed: 45,
                    primary_color: "#F59E0B".into(),
                }),
                audio_input: None,
            },
        );

        states.insert(
            "virtual:bench-m1".into(),
            DeviceState {
                device_id: "virtual:bench-m1".into(),
                active_onboard_slot: 0,
                onboard_dirty: false,
                battery: Some(BatteryState {
                    percentage: 84,
                    status: ChargingStatus::Discharging,
                }),
                dpi_stages: Some(vec![
                    DpiStage {
                        dpi: 400,
                        color: "#38BDF8".into(),
                    },
                    DpiStage {
                        dpi: 800,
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
                polling_rate_hz: Some(1000),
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
                    MouseButtonBinding {
                        id: 6,
                        action: "Next DPI Stage".into(),
                    },
                ]),
                active_layer: None,
                keymap: None,
                macros: None,
                lighting: Some(LightingState {
                    enabled: true,
                    effect: "Static".into(),
                    brightness: 60,
                    speed: 30,
                    primary_color: "#F59E0B".into(),
                }),
                audio_input: None,
            },
        );

        states.insert(
            "virtual:bench-cast".into(),
            DeviceState {
                device_id: "virtual:bench-cast".into(),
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
                audio_input: Some(AudioInputState {
                    gain_scalar: 0.72,
                    gain_db: 12.0,
                    muted: false,
                    monitoring_level: 0.35,
                    high_pass_filter: true,
                    clipguard: true,
                    polar_pattern: Some("Cardioid".into()),
                    led_ring_enabled: true,
                }),
            },
        );

        Self {
            states: Mutex::new(states),
            logs: Mutex::new(Vec::new()),
        }
    }

    fn push_log(&self, device_id: &str, direction: PacketDirection, summary: &str, hex: &str) {
        let mut guard = self.logs.lock();
        if guard.len() > 256 {
            guard.drain(0..64);
        }
        guard.push(PacketLogEntry {
            timestamp_ms: Utc::now().timestamp_millis(),
            device_id: device_id.to_string(),
            protocol: ProtocolId::Virtual,
            direction,
            summary: summary.to_string(),
            hex_payload: hex.to_string(),
        });
    }
}

impl ProtocolDriver for VirtualDriver {
    fn id(&self) -> ProtocolId {
        ProtocolId::Virtual
    }

    fn name(&self) -> &'static str {
        "Virtual Demo Hardware"
    }

    fn enumerate(&self, manifests: &[DeviceManifest]) -> SdkResult<Vec<DeviceDescriptor>> {
        let mapping = [
            ("virtual-ohc-kb75", "virtual:bench-75"),
            ("virtual-ohc-mouse-pro", "virtual:bench-m1"),
            ("virtual-ohc-mic-studio", "virtual:bench-cast"),
        ];

        let mut list = Vec::new();
        for (manifest_slug, dev_id) in mapping {
            if let Some(m) = manifests.iter().find(|m| m.id == manifest_slug) {
                let vid = m
                    .usb
                    .as_ref()
                    .and_then(|u| ohc_sdk::UsbMatch::parse_hex_u16(&u.vendor_id));
                let pid = m
                    .usb
                    .as_ref()
                    .and_then(|u| u.product_ids.first())
                    .and_then(|p| ohc_sdk::UsbMatch::parse_hex_u16(p));

                list.push(DeviceDescriptor {
                    id: dev_id.to_string(),
                    manifest_id: Some(m.id.clone()),
                    brand: m.brand.clone(),
                    model: m.model.clone(),
                    category: m.category,
                    protocol: ProtocolId::Virtual,
                    vendor_id: vid,
                    product_id: pid,
                    connected: true,
                    is_virtual: true,
                    capabilities: m.capabilities.clone(),
                    layout: m.layout.clone(),
                });
            }
        }
        Ok(list)
    }

    fn read_state(&self, device_id: &str) -> SdkResult<DeviceState> {
        self.states
            .lock()
            .get(device_id)
            .cloned()
            .ok_or_else(|| SdkError::DeviceNotFound(device_id.to_string()))
    }

    fn apply_command(&self, device_id: &str, command: DeviceCommand) -> SdkResult<DeviceState> {
        let mut guard = self.states.lock();
        let state = guard
            .get_mut(device_id)
            .ok_or_else(|| SdkError::DeviceNotFound(device_id.to_string()))?;

        match command {
            DeviceCommand::SetDpiStages {
                stages,
                active_index,
            } => {
                let dpi = stages.get(active_index).map(|s| s.dpi).unwrap_or(800);
                let [hi, lo] = dpi.to_be_bytes();
                state.dpi_stages = Some(stages);
                state.active_dpi_stage = Some(active_index);
                state.onboard_dirty = true;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!("HID++ 0x2201 SetSensorDpi -> {dpi} DPI"),
                    &format!("11 FF 08 3A 00 {hi:02X} {lo:02X}"),
                );
            }
            DeviceCommand::SetPollingRate { hz } => {
                state.polling_rate_hz = Some(hz);
                state.onboard_dirty = true;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!("HID++ 0x8060/0x8061 SetReportRate -> {hz} Hz"),
                    &format!("11 FF 09 2A {:02X} 00 00", (hz / 125).min(255)),
                );
            }
            DeviceCommand::SetMouseButton { id, action } => {
                if let Some(b) = state
                    .mouse_buttons
                    .as_mut()
                    .and_then(|btns| btns.iter_mut().find(|b| b.id == id))
                {
                    b.action = action.clone();
                }
                state.onboard_dirty = true;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!("Button #{id} mapped -> {action}"),
                    &format!("11 FF 0B 3A {id:02X} 01 00"),
                );
            }
            DeviceCommand::SetKeyBinding {
                layer,
                row,
                col,
                keycode,
            } => {
                let map = state.keymap.get_or_insert_with(BTreeMap::new);
                map.insert(format!("{layer}:{row}:{col}"), keycode.clone());
                state.onboard_dirty = true;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!("VIA 0x05 SetKey L{layer} ({row},{col}) -> {keycode}"),
                    &format!("05 {layer:02X} {row:02X} {col:02X} 00 04"),
                );
            }
            DeviceCommand::SetActiveLayer { layer } => {
                state.active_layer = Some(layer);
            }
            DeviceCommand::SetMacro { slot } => {
                let macros = state.macros.get_or_insert_with(Vec::new);
                if let Some(existing) = macros.iter_mut().find(|m| m.id == slot.id) {
                    *existing = slot.clone();
                } else {
                    macros.push(slot.clone());
                }
                state.onboard_dirty = true;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!("VIA Macro slot #{} updated ({})", slot.id, slot.name),
                    "0E 00 10 00",
                );
            }
            DeviceCommand::SetLighting { lighting } => {
                let brightness = lighting.brightness;
                let effect = lighting.effect.clone();
                state.lighting = Some(lighting);
                state.onboard_dirty = true;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!("Lighting -> {effect} ({brightness}%)"),
                    &format!("07 03 01 {brightness:02X}"),
                );
            }
            DeviceCommand::SetAudioInput {
                gain_scalar,
                muted,
                monitoring_level,
                high_pass_filter,
                clipguard,
                polar_pattern,
                led_ring_enabled,
            } => {
                if let Some(audio) = state.audio_input.as_mut() {
                    if let Some(g) = gain_scalar {
                        audio.gain_scalar = g.clamp(0.0, 1.0);
                        audio.gain_db = -36.0 + audio.gain_scalar * 72.0;
                    }
                    if let Some(m) = muted {
                        audio.muted = m;
                    }
                    if let Some(mon) = monitoring_level {
                        audio.monitoring_level = mon.clamp(0.0, 1.0);
                    }
                    if let Some(hpf) = high_pass_filter {
                        audio.high_pass_filter = hpf;
                    }
                    if let Some(cg) = clipguard {
                        audio.clipguard = cg;
                    }
                    if let Some(pp) = polar_pattern {
                        audio.polar_pattern = Some(pp);
                    }
                    if let Some(led) = led_ring_enabled {
                        audio.led_ring_enabled = led;
                    }
                    self.push_log(
                        device_id,
                        PacketDirection::Info,
                        &format!(
                            "Audio Gain={:.0}% ({:+.1} dB) Mute={}",
                            audio.gain_scalar * 100.0,
                            audio.gain_db,
                            audio.muted
                        ),
                        "WASAPI/SIM",
                    );
                }
            }
            DeviceCommand::SelectOnboardSlot { slot } => {
                state.active_onboard_slot = slot;
                self.push_log(
                    device_id,
                    PacketDirection::Tx,
                    &format!("Selected onboard profile slot #{slot}"),
                    &format!("11 FF 81 1A {slot:02X}"),
                );
            }
        }

        Ok(state.clone())
    }

    fn commit_onboard(&self, device_id: &str) -> SdkResult<()> {
        let mut guard = self.states.lock();
        let state = guard
            .get_mut(device_id)
            .ok_or_else(|| SdkError::DeviceNotFound(device_id.to_string()))?;
        state.onboard_dirty = false;
        self.push_log(
            device_id,
            PacketDirection::Tx,
            "Committed configuration to onboard EEPROM — safe to close app (0% RAM)",
            "09 03 00 00",
        );
        Ok(())
    }

    fn read_audio_peak(&self, device_id: &str) -> SdkResult<Option<f32>> {
        let guard = self.states.lock();
        let Some(state) = guard.get(device_id) else {
            return Ok(None);
        };
        let Some(audio) = state.audio_input.as_ref() else {
            return Ok(None);
        };
        if audio.muted {
            return Ok(Some(0.0));
        }
        // Smooth deterministic speech-like waveform for live VU testing
        let t = (Utc::now().timestamp_millis() as f64) / 1000.0;
        let envelope = (0.35 + 0.30 * (t * 3.1).sin().abs() + 0.20 * (t * 7.7).cos().abs()) as f32;
        Ok(Some((envelope * audio.gain_scalar).clamp(0.0, 0.98)))
    }

    fn drain_packet_logs(&self) -> Vec<PacketLogEntry> {
        let mut guard = self.logs.lock();
        std::mem::take(&mut *guard)
    }
}
