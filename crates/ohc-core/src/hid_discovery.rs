//! Generic USB HID discovery fallback + starter JSON manifest generator for community PRs.

use hidapi::HidApi;
use ohc_sdk::{
    DeviceCapabilities, DeviceCategory, DeviceDescriptor, DeviceManifest, ProtocolId, SdkResult,
    UsbMatch,
};
use std::collections::BTreeSet;

/// Enumerates connected USB HID devices not already claimed by a dedicated protocol driver.
pub fn discover_unclaimed_hid(
    claimed_vid_pids: &BTreeSet<(u16, u16)>,
) -> SdkResult<Vec<DeviceDescriptor>> {
    let Ok(api) = HidApi::new() else {
        return Ok(Vec::new());
    };

    let mut seen = BTreeSet::new();
    let mut results = Vec::new();

    for info in api.device_list() {
        let vid = info.vendor_id();
        let pid = info.product_id();
        if vid == 0 || pid == 0 || claimed_vid_pids.contains(&(vid, pid)) || !seen.insert((vid, pid)) {
            continue;
        }

        // Only surface likely desktop peripherals (Generic Desktop Keyboard/Mouse or Vendor pages)
        let usage_page = info.usage_page();
        let usage = info.usage();
        let category = match (usage_page, usage) {
            (0x0001, 0x0006) => DeviceCategory::Keyboard,
            (0x0001, 0x0002) => DeviceCategory::Mouse,
            (0xFF00..=0xFFFF, _) => DeviceCategory::Keyboard,
            _ => continue,
        };

        let brand = info
            .manufacturer_string()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("Unknown Vendor")
            .to_string();
        let model = info
            .product_string()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("Generic USB HID Peripheral")
            .to_string();

        results.push(DeviceDescriptor {
            id: format!("generic:{vid:04x}:{pid:04x}"),
            manifest_id: None,
            brand,
            model,
            category,
            protocol: ProtocolId::GenericHid,
            vendor_id: Some(vid),
            product_id: Some(pid),
            connected: true,
            is_virtual: false,
            capabilities: DeviceCapabilities::default(),
            layout: None,
        });
    }

    Ok(results)
}

/// Generates a valid starter JSON manifest string pre-filled with a connected device's VID/PID.
pub fn build_starter_manifest(descriptor: &DeviceDescriptor) -> SdkResult<String> {
    let slug = format!("{}-{}", descriptor.brand, descriptor.model)
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect::<String>()
        .split('-')
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join("-");

    let usb = descriptor.vendor_id.zip(descriptor.product_id).map(|(v, p)| UsbMatch {
        vendor_id: format!("0x{v:04X}"),
        product_ids: vec![format!("0x{p:04X}")],
        usage_page: None,
        usage: None,
    });

    let manifest = DeviceManifest {
        schema_version: "1.0".into(),
        id: if slug.is_empty() {
            "custom-device".into()
        } else {
            slug
        },
        brand: descriptor.brand.clone(),
        model: descriptor.model.clone(),
        category: descriptor.category,
        protocol: descriptor.protocol,
        usb,
        audio_match: None,
        capabilities: descriptor.capabilities.clone(),
        layout: descriptor.layout.clone(),
        notes: Some("Generated starter manifest from OpenHardwareCustom. Fill in capabilities and open a PR!".into()),
    };

    serde_json::to_string_pretty(&manifest)
        .map_err(|e| ohc_sdk::SdkError::Manifest(e.to_string()))
}
