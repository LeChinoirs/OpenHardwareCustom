//! Logitech HID++ 2.0 frame codec and client over pluggable transport.

use hidapi::HidDevice;
use ohc_sdk::{BatteryState, SdkError, SdkResult};
use std::collections::BTreeMap;

use crate::features::{
    extended_hz_to_index, hz_to_interval_ms, interval_ms_to_hz, parse_unified_battery,
    FEATURE_ADJUSTABLE_DPI, FEATURE_EXTENDED_REPORT_RATE, FEATURE_REPORT_RATE,
    FEATURE_UNIFIED_BATTERY,
};

pub const LOGITECH_VID: u16 = 0x046D;
pub const LOGITECH_USAGE_PAGE_SHORT: u16 = 0xFF00;
pub const LOGITECH_USAGE_PAGE_LONG: u16 = 0xFF43;

pub const REPORT_ID_SHORT: u8 = 0x10;
pub const REPORT_ID_LONG: u8 = 0x11;
pub const LONG_PACKET_LEN: usize = 20;
const SOFTWARE_ID: u8 = 0x0A;

pub trait HidppTransport {
    fn exchange(&mut self, request: &[u8; LONG_PACKET_LEN]) -> SdkResult<[u8; LONG_PACKET_LEN]>;
}

pub struct HidHidppTransport {
    device: HidDevice,
}

impl HidHidppTransport {
    pub fn new(device: HidDevice) -> Self {
        Self { device }
    }
}

impl HidppTransport for HidHidppTransport {
    fn exchange(&mut self, request: &[u8; LONG_PACKET_LEN]) -> SdkResult<[u8; LONG_PACKET_LEN]> {
        self.device
            .write(request)
            .map_err(|e| SdkError::HidIo(format!("HID++ write failed: {e}")))?;

        let mut resp = [0u8; LONG_PACKET_LEN];
        let n = self
            .device
            .read_timeout(&mut resp, 500)
            .map_err(|e| SdkError::HidIo(format!("HID++ read failed: {e}")))?;

        if n < 7 {
            return Err(SdkError::Protocol("HID++ response timed out or truncated".into()));
        }
        // HID++ 2.0 error report sets byte[2] == 0xFF
        if resp[2] == 0xFF {
            return Err(SdkError::Protocol(format!(
                "HID++ device error 0x{:02X} for feature index 0x{:02X}",
                resp[5], resp[3]
            )));
        }
        Ok(resp)
    }
}

pub struct HidppClient<T: HidppTransport> {
    transport: T,
    device_index: u8,
    feature_cache: BTreeMap<u16, u8>,
}

impl<T: HidppTransport> HidppClient<T> {
    pub fn new(transport: T, device_index: u8) -> Self {
        Self {
            transport,
            device_index,
            feature_cache: BTreeMap::new(),
        }
    }

    pub fn build_long_frame(
        device_index: u8,
        feature_index: u8,
        function_id: u8,
        params: &[u8],
    ) -> [u8; LONG_PACKET_LEN] {
        let mut frame = [0u8; LONG_PACKET_LEN];
        frame[0] = REPORT_ID_LONG;
        frame[1] = device_index;
        frame[2] = feature_index;
        frame[3] = ((function_id & 0x0F) << 4) | (SOFTWARE_ID & 0x0F);
        let copy_len = params.len().min(LONG_PACKET_LEN - 4);
        frame[4..4 + copy_len].copy_from_slice(&params[..copy_len]);
        frame
    }

    /// Resolves a 16-bit HID++ 2.0 feature ID to its runtime feature index via Root (`0x0000`).
    pub fn resolve_feature(&mut self, feature_id: u16) -> SdkResult<u8> {
        if let Some(&idx) = self.feature_cache.get(&feature_id) {
            return Ok(idx);
        }
        let [hi, lo] = feature_id.to_be_bytes();
        let req = Self::build_long_frame(self.device_index, 0x00, 0x00, &[hi, lo]);
        let resp = self.transport.exchange(&req)?;
        let idx = resp[4];
        if idx == 0 {
            return Err(SdkError::Unsupported(format!(
                "HID++ feature 0x{feature_id:04X} not supported by device"
            )));
        }
        self.feature_cache.insert(feature_id, idx);
        Ok(idx)
    }

    pub fn get_sensor_dpi(&mut self, sensor_index: u8) -> SdkResult<u16> {
        let feat_idx = self.resolve_feature(FEATURE_ADJUSTABLE_DPI)?;
        let req = Self::build_long_frame(self.device_index, feat_idx, 0x02, &[sensor_index]);
        let resp = self.transport.exchange(&req)?;
        Ok(u16::from_be_bytes([resp[5], resp[6]]))
    }

    pub fn set_sensor_dpi(
        &mut self,
        sensor_index: u8,
        dpi: u16,
    ) -> SdkResult<[u8; LONG_PACKET_LEN]> {
        let feat_idx = self.resolve_feature(FEATURE_ADJUSTABLE_DPI)?;
        let [hi, lo] = dpi.to_be_bytes();
        let req = Self::build_long_frame(self.device_index, feat_idx, 0x03, &[sensor_index, hi, lo]);
        self.transport.exchange(&req)?;
        Ok(req)
    }

    pub fn get_report_rate_hz(&mut self) -> SdkResult<u16> {
        let feat_idx = self.resolve_feature(FEATURE_REPORT_RATE)?;
        let req = Self::build_long_frame(self.device_index, feat_idx, 0x01, &[]);
        let resp = self.transport.exchange(&req)?;
        interval_ms_to_hz(resp[4])
            .ok_or_else(|| SdkError::Protocol(format!("Unknown HID++ interval {}ms", resp[4])))
    }

    pub fn set_report_rate_hz(&mut self, hz: u16) -> SdkResult<[u8; LONG_PACKET_LEN]> {
        if hz > 1000 {
            let feat_idx = self.resolve_feature(FEATURE_EXTENDED_REPORT_RATE)?;
            let rate_idx = extended_hz_to_index(hz)
                .ok_or_else(|| SdkError::InvalidParameter(format!("Unsupported polling rate: {hz} Hz")))?;
            let req = Self::build_long_frame(self.device_index, feat_idx, 0x02, &[rate_idx]);
            self.transport.exchange(&req)?;
            return Ok(req);
        }

        let feat_idx = self.resolve_feature(FEATURE_REPORT_RATE)?;
        let interval = hz_to_interval_ms(hz)
            .ok_or_else(|| SdkError::InvalidParameter(format!("Unsupported polling rate: {hz} Hz")))?;
        let req = Self::build_long_frame(self.device_index, feat_idx, 0x02, &[interval]);
        self.transport.exchange(&req)?;
        Ok(req)
    }

    pub fn get_battery(&mut self) -> SdkResult<BatteryState> {
        let feat_idx = self.resolve_feature(FEATURE_UNIFIED_BATTERY)?;
        let req = Self::build_long_frame(self.device_index, feat_idx, 0x01, &[]);
        let resp = self.transport.exchange(&req)?;
        parse_unified_battery(&resp[4..])
            .ok_or_else(|| SdkError::Protocol("Invalid Unified Battery response".into()))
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
    use ohc_sdk::ChargingStatus;
    use std::collections::VecDeque;

    struct MockHidppTransport {
        responses: VecDeque<[u8; LONG_PACKET_LEN]>,
    }

    impl HidppTransport for MockHidppTransport {
        fn exchange(&mut self, _request: &[u8; LONG_PACKET_LEN]) -> SdkResult<[u8; LONG_PACKET_LEN]> {
            self.responses
                .pop_front()
                .ok_or_else(|| SdkError::Protocol("Missing mock HID++ response".into()))
        }
    }

    #[test]
    fn resolves_dpi_feature_and_sets_1600_dpi() {
        let mut root_resp = [0u8; LONG_PACKET_LEN];
        root_resp[0] = REPORT_ID_LONG;
        root_resp[4] = 0x08; // 0x2201 mapped to index 0x08

        let mut get_dpi_resp = [0u8; LONG_PACKET_LEN];
        get_dpi_resp[0] = REPORT_ID_LONG;
        get_dpi_resp[4] = 0x00;
        get_dpi_resp[5] = 0x03;
        get_dpi_resp[6] = 0x20; // 800 DPI

        let mut set_dpi_resp = [0u8; LONG_PACKET_LEN];
        set_dpi_resp[0] = REPORT_ID_LONG;

        let mut root_bat_resp = [0u8; LONG_PACKET_LEN];
        root_bat_resp[4] = 0x05;

        let mut bat_resp = [0u8; LONG_PACKET_LEN];
        bat_resp[4] = 91; // 91%
        bat_resp[6] = 0x00; // Discharging

        let transport = MockHidppTransport {
            responses: vec![root_resp, get_dpi_resp, set_dpi_resp, root_bat_resp, bat_resp].into(),
        };

        let mut client = HidppClient::new(transport, 0xFF);
        assert_eq!(client.get_sensor_dpi(0).unwrap(), 800);

        let sent = client.set_sensor_dpi(0, 1600).unwrap();
        assert_eq!(&sent[..7], &[0x11, 0xFF, 0x08, 0x3A, 0x00, 0x06, 0x40]);

        let bat = client.get_battery().unwrap();
        assert_eq!(bat.percentage, 91);
        assert_eq!(bat.status, ChargingStatus::Discharging);
    }
}
