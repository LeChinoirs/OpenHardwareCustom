use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

use crate::manifest::DeviceLayout;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "lowercase")]
pub enum DeviceCategory {
    Keyboard,
    Mouse,
    Microphone,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "kebab-case")]
pub enum ProtocolId {
    Via,
    Hidpp20,
    Wasapi,
    GenericHid,
    Virtual,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OnboardMemoryCapability {
    pub supported: bool,
    pub profile_slots: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BatteryCapability {
    pub supported: bool,
    pub rechargeable: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DpiCapability {
    pub min: u16,
    pub max: u16,
    pub step: u16,
    pub max_stages: u8,
    pub default_stages: Vec<u16>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PollingRateCapability {
    pub supported_hz: Vec<u16>,
    pub default_hz: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct KeymapCapability {
    pub layers: u8,
    pub rows: u8,
    pub cols: u8,
    pub supports_macros: bool,
    pub max_macro_slots: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LightingCapability {
    pub supported: bool,
    pub per_key: bool,
    pub zones: Vec<String>,
    pub effects: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AudioInputCapability {
    pub gain_range_db: [f32; 2],
    pub has_mute: bool,
    pub has_monitoring: bool,
    pub has_vu_meter: bool,
    #[serde(default)]
    pub hardware_controls: Vec<String>,
    #[serde(default)]
    pub polar_patterns: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DeviceCapabilities {
    #[serde(default)]
    pub onboard_memory: Option<OnboardMemoryCapability>,
    #[serde(default)]
    pub battery: Option<BatteryCapability>,
    #[serde(default)]
    pub dpi: Option<DpiCapability>,
    #[serde(default)]
    pub polling_rate: Option<PollingRateCapability>,
    #[serde(default)]
    pub keymap: Option<KeymapCapability>,
    #[serde(default)]
    pub lighting: Option<LightingCapability>,
    #[serde(default)]
    pub audio_input: Option<AudioInputCapability>,
}

/// Summary descriptor returned during device discovery.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DeviceDescriptor {
    pub id: String,
    pub manifest_id: Option<String>,
    pub brand: String,
    pub model: String,
    pub category: DeviceCategory,
    pub protocol: ProtocolId,
    pub vendor_id: Option<u16>,
    pub product_id: Option<u16>,
    pub connected: bool,
    pub is_virtual: bool,
    pub capabilities: DeviceCapabilities,
    #[serde(default)]
    pub layout: Option<DeviceLayout>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ChargingStatus {
    Discharging,
    Charging,
    Full,
    Fault,
    Unknown,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BatteryState {
    pub percentage: u8,
    pub status: ChargingStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DpiStage {
    pub dpi: u16,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MouseButtonBinding {
    pub id: u8,
    pub action: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct KeyBinding {
    pub layer: u8,
    pub row: u8,
    pub col: u8,
    pub keycode: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MacroSlot {
    pub id: u8,
    pub name: String,
    pub sequence: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LightingState {
    pub enabled: bool,
    pub effect: String,
    pub brightness: u8,
    pub speed: u8,
    pub primary_color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AudioInputState {
    /// Normalized 0.0..=1.0 OS scalar gain.
    pub gain_scalar: f32,
    /// Equivalent dB readout (if supported by endpoint).
    pub gain_db: f32,
    pub muted: bool,
    pub monitoring_level: f32,
    pub high_pass_filter: bool,
    pub clipguard: bool,
    pub polar_pattern: Option<String>,
    pub led_ring_enabled: bool,
}

/// Complete live configuration state for any device.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DeviceState {
    pub device_id: String,
    pub active_onboard_slot: u8,
    pub onboard_dirty: bool,
    #[serde(default)]
    pub battery: Option<BatteryState>,
    #[serde(default)]
    pub dpi_stages: Option<Vec<DpiStage>>,
    #[serde(default)]
    pub active_dpi_stage: Option<usize>,
    #[serde(default)]
    pub polling_rate_hz: Option<u16>,
    #[serde(default)]
    pub mouse_buttons: Option<Vec<MouseButtonBinding>>,
    #[serde(default)]
    pub active_layer: Option<u8>,
    /// Keyed by `"layer:row:col"` -> QMK keycode label (e.g. `"KC_ESC"`).
    #[serde(default)]
    pub keymap: Option<BTreeMap<String, String>>,
    #[serde(default)]
    pub macros: Option<Vec<MacroSlot>>,
    #[serde(default)]
    pub lighting: Option<LightingState>,
    #[serde(default)]
    pub audio_input: Option<AudioInputState>,
}

/// Strongly typed hardware mutation commands sent from UI / profiles to drivers.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum DeviceCommand {
    SetDpiStages {
        stages: Vec<DpiStage>,
        active_index: usize,
    },
    SetPollingRate {
        hz: u16,
    },
    SetMouseButton {
        id: u8,
        action: String,
    },
    SetKeyBinding {
        layer: u8,
        row: u8,
        col: u8,
        keycode: String,
    },
    SetActiveLayer {
        layer: u8,
    },
    SetMacro {
        slot: MacroSlot,
    },
    SetLighting {
        lighting: LightingState,
    },
    SetAudioInput {
        gain_scalar: Option<f32>,
        muted: Option<bool>,
        monitoring_level: Option<f32>,
        high_pass_filter: Option<bool>,
        clipguard: Option<bool>,
        polar_pattern: Option<String>,
        led_ring_enabled: Option<bool>,
    },
    SelectOnboardSlot {
        slot: u8,
    },
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum PacketDirection {
    Tx,
    Rx,
    Info,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PacketLogEntry {
    pub timestamp_ms: i64,
    pub device_id: String,
    pub protocol: ProtocolId,
    pub direction: PacketDirection,
    pub summary: String,
    pub hex_payload: String,
}

/// Portable user profile stored as JSON.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub schema_version: String,
    pub id: String,
    pub name: String,
    pub device_id: String,
    #[serde(default)]
    pub app_triggers: Vec<String>,
    pub created_at: String,
    pub settings: DeviceState,
}
