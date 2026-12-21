//! Logitech HID++ 2.0 feature IDs and capability parsers.

use ohc_sdk::{BatteryState, ChargingStatus};

pub const FEATURE_ROOT: u16 = 0x0000;
pub const FEATURE_SET: u16 = 0x0001;
pub const FEATURE_DEVICE_NAME: u16 = 0x0005;
pub const FEATURE_BATTERY_LEGACY: u16 = 0x1000;
pub const FEATURE_UNIFIED_BATTERY: u16 = 0x1004;
pub const FEATURE_ADJUSTABLE_DPI: u16 = 0x2201;
pub const FEATURE_REPORT_RATE: u16 = 0x8060;
pub const FEATURE_EXTENDED_REPORT_RATE: u16 = 0x8061;
pub const FEATURE_ONBOARD_PROFILES: u16 = 0x8100;

/// Decodes a HID++ 2.0 `0x2201` GetSensorDpiList payload.
///
/// Per Logitech HID++ 2.0 spec:
/// Values are big-endian `u16` entries. A value with upper 3 bits `0xE000`
/// encodes a step size (`val & 0x1FFF`) between the preceding min and following max.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DpiListSpec {
    pub min: u16,
    pub max: u16,
    pub step: u16,
    pub discrete_values: Vec<u16>,
}

pub fn parse_dpi_list(payload: &[u8]) -> Option<DpiListSpec> {
    let mut values = Vec::new();
    for chunk in payload.chunks_exact(2) {
        let val = u16::from_be_bytes([chunk[0], chunk[1]]);
        if val == 0 {
            break;
        }
        values.push(val);
    }

    if values.len() >= 3 && (values[1] & 0xE000) == 0xE000 {
        let min = values[0];
        let step = values[1] & 0x1FFF;
        let max = values[2];
        return Some(DpiListSpec {
            min,
            max,
            step: step.max(1),
            discrete_values: Vec::new(),
        });
    }

    if !values.is_empty() {
        let min = *values.iter().min()?;
        let max = *values.iter().max()?;
        return Some(DpiListSpec {
            min,
            max,
            step: 50,
            discrete_values: values,
        });
    }

    None
}

/// Decodes a HID++ 2.0 `0x1004` Unified Battery GetStatus payload.
pub fn parse_unified_battery(payload: &[u8]) -> Option<BatteryState> {
    if payload.len() < 3 {
        return None;
    }
    let percentage = payload[0].min(100);
    let status = match payload[2] {
        0x00 => ChargingStatus::Discharging,
        0x01 | 0x02 => ChargingStatus::Charging,
        0x03 => ChargingStatus::Full,
        0x04 => ChargingStatus::Fault,
        _ => ChargingStatus::Unknown,
    };
    Some(BatteryState { percentage, status })
}

/// Converts a standard HID++ `0x8060` report interval (ms) to Hz.
pub fn interval_ms_to_hz(interval_ms: u8) -> Option<u16> {
    match interval_ms {
        1 => Some(1000),
        2 => Some(500),
        4 => Some(250),
        8 => Some(125),
        _ => None,
    }
}

/// Converts Hz to standard HID++ `0x8060` interval (ms).
pub fn hz_to_interval_ms(hz: u16) -> Option<u8> {
    match hz {
        1000 => Some(1),
        500 => Some(2),
        250 => Some(4),
        125 => Some(8),
        _ => None,
    }
}

/// Maps extended polling rates (`0x8061`) index <-> Hz.
pub fn extended_hz_to_index(hz: u16) -> Option<u8> {
    match hz {
        125 => Some(0),
        250 => Some(1),
        500 => Some(2),
        1000 => Some(3),
        2000 => Some(4),
        4000 => Some(5),
        8000 => Some(6),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_step_encoded_dpi_range() {
        // min = 100 (0x0064), step = 50 (0xE032), max = 32000 (0x7D00)
        let bytes = [0x00, 0x64, 0xE0, 0x32, 0x7D, 0x00, 0x00, 0x00];
        let spec = parse_dpi_list(&bytes).expect("valid dpi range");
        assert_eq!(spec.min, 100);
        assert_eq!(spec.step, 50);
        assert_eq!(spec.max, 32000);
    }

    #[test]
    fn parses_unified_battery_status() {
        let state = parse_unified_battery(&[84, 0x04, 0x00]).expect("battery");
        assert_eq!(state.percentage, 84);
        assert_eq!(state.status, ChargingStatus::Discharging);

        let charging = parse_unified_battery(&[62, 0x04, 0x01]).expect("charging");
        assert_eq!(charging.status, ChargingStatus::Charging);
    }
}
