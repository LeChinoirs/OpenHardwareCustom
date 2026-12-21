use serde::{Deserialize, Serialize};

use crate::types::{DeviceCapabilities, DeviceCategory, ProtocolId};

/// Declarative USB matching metadata loaded from `devices/<brand>/<model>.json`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UsbMatch {
    pub vendor_id: String,
    pub product_ids: Vec<String>,
    #[serde(default)]
    pub usage_page: Option<String>,
    #[serde(default)]
    pub usage: Option<String>,
}

impl UsbMatch {
    pub fn parse_hex_u16(value: &str) -> Option<u16> {
        let trimmed = value
            .trim()
            .strip_prefix("0x")
            .or_else(|| value.trim().strip_prefix("0X"))
            .unwrap_or(value.trim());
        u16::from_str_radix(trimmed, 16).ok()
    }

    pub fn matches_vid_pid(&self, vid: u16, pid: u16) -> bool {
        let Some(v) = Self::parse_hex_u16(&self.vendor_id) else {
            return false;
        };
        if v != vid {
            return false;
        }
        self.product_ids
            .iter()
            .filter_map(|p| Self::parse_hex_u16(p))
            .any(|p| p == pid)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AudioMatch {
    #[serde(default)]
    pub name_contains: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct KeyLayoutItem {
    pub row: u8,
    pub col: u8,
    pub x: f32,
    pub y: f32,
    pub w: f32,
    #[serde(default)]
    pub h: Option<f32>,
    pub label: String,
    pub default_keycode: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MouseButtonItem {
    pub id: u8,
    pub label: String,
    pub default_action: String,
    pub x: f32,
    pub y: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "type", rename_all = "lowercase")]
pub enum DeviceLayout {
    Keyboard {
        keys: Vec<KeyLayoutItem>,
    },
    Mouse {
        silhouette: String,
        buttons: Vec<MouseButtonItem>,
    },
}

/// Complete hardware manifest matching `schemas/device.schema.json`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DeviceManifest {
    pub schema_version: String,
    pub id: String,
    pub brand: String,
    pub model: String,
    pub category: DeviceCategory,
    pub protocol: ProtocolId,
    #[serde(default)]
    pub usb: Option<UsbMatch>,
    #[serde(default)]
    pub audio_match: Option<AudioMatch>,
    pub capabilities: DeviceCapabilities,
    #[serde(default)]
    pub layout: Option<DeviceLayout>,
    #[serde(default)]
    pub notes: Option<String>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_hex_vid_pid() {
        let usb = UsbMatch {
            vendor_id: "0x046D".into(),
            product_ids: vec!["0xC54D".into(), "0xC09B".into()],
            usage_page: Some("0xFF00".into()),
            usage: Some("0x01".into()),
        };
        assert!(usb.matches_vid_pid(0x046D, 0xC54D));
        assert!(usb.matches_vid_pid(0x046D, 0xC09B));
        assert!(!usb.matches_vid_pid(0x046D, 0x1234));
        assert!(!usb.matches_vid_pid(0x3434, 0xC54D));
    }
}
