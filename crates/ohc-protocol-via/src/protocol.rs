//! QMK / VIA Protocol v3 Raw HID wire encoder & decoder.

use hidapi::HidDevice;
use ohc_sdk::{SdkError, SdkResult};

pub const VIA_USAGE_PAGE: u16 = 0xFF60;
pub const VIA_USAGE: u16 = 0x61;
pub const VIA_PACKET_SIZE: usize = 32;

/// VIA Raw HID Command IDs from QMK `quantum/via.h`.
#[repr(u8)]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ViaCommandId {
    GetProtocolVersion = 0x01,
    GetKeyboardValue = 0x02,
    SetKeyboardValue = 0x03,
    DynamicKeymapGetKeycode = 0x04,
    DynamicKeymapSetKeycode = 0x05,
    DynamicKeymapReset = 0x06,
    CustomSetValue = 0x07,
    CustomGetValue = 0x08,
    CustomSave = 0x09,
    DynamicKeymapGetLayerCount = 0x11,
    Unhandled = 0xFF,
}

/// QMK VIA custom channel for RGB Matrix (channel 3).
pub const VIA_CHANNEL_RGB_MATRIX: u8 = 0x03;
pub const RGB_MATRIX_VALUE_BRIGHTNESS: u8 = 0x01;
pub const RGB_MATRIX_VALUE_EFFECT: u8 = 0x02;
pub const RGB_MATRIX_VALUE_EFFECT_SPEED: u8 = 0x03;
pub const RGB_MATRIX_VALUE_COLOR: u8 = 0x04;

pub trait ViaTransport {
    fn exchange(&mut self, request: &[u8; VIA_PACKET_SIZE]) -> SdkResult<[u8; VIA_PACKET_SIZE]>;
}

pub struct HidViaTransport {
    device: HidDevice,
}

impl HidViaTransport {
    pub fn new(device: HidDevice) -> Self {
        Self { device }
    }
}

impl ViaTransport for HidViaTransport {
    fn exchange(&mut self, request: &[u8; VIA_PACKET_SIZE]) -> SdkResult<[u8; VIA_PACKET_SIZE]> {
        // Windows hidapi requires leading 0x00 Report ID byte for unnumbered Raw HID reports.
        let mut out = [0u8; VIA_PACKET_SIZE + 1];
        out[0] = 0x00;
        out[1..].copy_from_slice(request);

        self.device
            .write(&out)
            .map_err(|e| SdkError::HidIo(format!("VIA write failed: {e}")))?;

        let mut resp = [0u8; VIA_PACKET_SIZE];
        let n = self
            .device
            .read_timeout(&mut resp, 500)
            .map_err(|e| SdkError::HidIo(format!("VIA read failed: {e}")))?;

        if n == 0 {
            return Err(SdkError::Protocol("VIA response timed out".into()));
        }
        if resp[0] == ViaCommandId::Unhandled as u8 {
            return Err(SdkError::Unsupported(format!(
                "Keyboard returned id_unhandled (0xFF) for command 0x{:02X}",
                request[0]
            )));
        }
        Ok(resp)
    }
}

pub struct ViaClient<T: ViaTransport> {
    transport: T,
}

impl<T: ViaTransport> ViaClient<T> {
    pub fn new(transport: T) -> Self {
        Self { transport }
    }

    pub fn get_protocol_version(&mut self) -> SdkResult<u16> {
        let mut req = [0u8; VIA_PACKET_SIZE];
        req[0] = ViaCommandId::GetProtocolVersion as u8;
        let resp = self.transport.exchange(&req)?;
        Ok(u16::from_be_bytes([resp[1], resp[2]]))
    }

    pub fn get_layer_count(&mut self) -> SdkResult<u8> {
        let mut req = [0u8; VIA_PACKET_SIZE];
        req[0] = ViaCommandId::DynamicKeymapGetLayerCount as u8;
        let resp = self.transport.exchange(&req)?;
        Ok(resp[1])
    }

    pub fn get_keycode(&mut self, layer: u8, row: u8, col: u8) -> SdkResult<u16> {
        let mut req = [0u8; VIA_PACKET_SIZE];
        req[0] = ViaCommandId::DynamicKeymapGetKeycode as u8;
        req[1] = layer;
        req[2] = row;
        req[3] = col;
        let resp = self.transport.exchange(&req)?;
        Ok(u16::from_be_bytes([resp[4], resp[5]]))
    }

    pub fn set_keycode(
        &mut self,
        layer: u8,
        row: u8,
        col: u8,
        keycode: u16,
    ) -> SdkResult<[u8; VIA_PACKET_SIZE]> {
        let mut req = [0u8; VIA_PACKET_SIZE];
        req[0] = ViaCommandId::DynamicKeymapSetKeycode as u8;
        req[1] = layer;
        req[2] = row;
        req[3] = col;
        let [hi, lo] = keycode.to_be_bytes();
        req[4] = hi;
        req[5] = lo;
        self.transport.exchange(&req)?;
        Ok(req)
    }

    pub fn get_rgb_matrix_brightness(&mut self) -> SdkResult<u8> {
        let mut req = [0u8; VIA_PACKET_SIZE];
        req[0] = ViaCommandId::CustomGetValue as u8;
        req[1] = VIA_CHANNEL_RGB_MATRIX;
        req[2] = RGB_MATRIX_VALUE_BRIGHTNESS;
        let resp = self.transport.exchange(&req)?;
        Ok(resp[3])
    }

    pub fn set_rgb_matrix_brightness(&mut self, brightness: u8) -> SdkResult<[u8; VIA_PACKET_SIZE]> {
        let mut req = [0u8; VIA_PACKET_SIZE];
        req[0] = ViaCommandId::CustomSetValue as u8;
        req[1] = VIA_CHANNEL_RGB_MATRIX;
        req[2] = RGB_MATRIX_VALUE_BRIGHTNESS;
        req[3] = brightness;
        self.transport.exchange(&req)?;
        Ok(req)
    }

    pub fn save_rgb_matrix(&mut self) -> SdkResult<[u8; VIA_PACKET_SIZE]> {
        let mut req = [0u8; VIA_PACKET_SIZE];
        req[0] = ViaCommandId::CustomSave as u8;
        req[1] = VIA_CHANNEL_RGB_MATRIX;
        self.transport.exchange(&req)?;
        Ok(req)
    }
}

pub fn format_hex(bytes: &[u8]) -> String {
    bytes
        .iter()
        .map(|b| format!("{b:02X}"))
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::VecDeque;

    struct MockViaTransport {
        responses: VecDeque<[u8; VIA_PACKET_SIZE]>,
    }

    impl MockViaTransport {
        fn with_responses(responses: Vec<[u8; VIA_PACKET_SIZE]>) -> Self {
            Self {
                responses: responses.into(),
            }
        }
    }

    impl ViaTransport for MockViaTransport {
        fn exchange(&mut self, _request: &[u8; VIA_PACKET_SIZE]) -> SdkResult<[u8; VIA_PACKET_SIZE]> {
            self.responses
                .pop_front()
                .ok_or_else(|| SdkError::Protocol("No mock response queued".into()))
        }
    }

    #[test]
    fn encodes_and_decodes_via_protocol_v12_and_keycodes() {
        let mut ver_resp = [0u8; VIA_PACKET_SIZE];
        ver_resp[0] = 0x01;
        ver_resp[1] = 0x00;
        ver_resp[2] = 0x0C; // VIA protocol v12

        let mut get_kc_resp = [0u8; VIA_PACKET_SIZE];
        get_kc_resp[0] = 0x04;
        get_kc_resp[1] = 0;
        get_kc_resp[2] = 0;
        get_kc_resp[3] = 0;
        get_kc_resp[4] = 0x00;
        get_kc_resp[5] = 0x29; // KC_ESC

        let mut set_kc_resp = [0u8; VIA_PACKET_SIZE];
        set_kc_resp[0] = 0x05;

        let transport = MockViaTransport::with_responses(vec![ver_resp, get_kc_resp, set_kc_resp]);
        let mut client = ViaClient::new(transport);

        assert_eq!(client.get_protocol_version().unwrap(), 12);
        assert_eq!(client.get_keycode(0, 0, 0).unwrap(), 0x0029);

        let sent = client.set_keycode(1, 2, 3, 0x0004).unwrap();
        assert_eq!(&sent[..6], &[0x05, 0x01, 0x02, 0x03, 0x00, 0x04]);
    }
}
