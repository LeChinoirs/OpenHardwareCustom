# Protocol Implementation Guide

This guide explains how to implement a new vendor protocol crate for OpenHardwareCustom.

## 1. Anatomy of a Protocol Crate

Every protocol driver lives in `crates/ohc-protocol-<name>/` and depends on `ohc-sdk`.
It must implement `ohc_sdk::ProtocolDriver`:

```rust
pub trait ProtocolDriver: Send + Sync {
    fn id(&self) -> ProtocolId;
    fn name(&self) -> &'static str;
    fn enumerate(&self, manifests: &[DeviceManifest]) -> SdkResult<Vec<DeviceDescriptor>>;
    fn read_state(&self, device_id: &str) -> SdkResult<DeviceState>;
    fn apply_command(&self, device_id: &str, command: DeviceCommand) -> SdkResult<DeviceState>;
    fn commit_onboard(&self, device_id: &str) -> SdkResult<()>;
}
```

## 2. Wire Transport Abstraction (Testable Without Physical Gear!)

**Never couple packet serialization directly to `hidapi::HidDevice`.**
Define a tiny transport trait inside your protocol crate:

```rust
pub trait RawTransport {
    fn write_report(&mut self, data: &[u8]) -> SdkResult<usize>;
    fn read_report(&mut self, buf: &mut [u8], timeout_ms: i32) -> SdkResult<usize>;
}
```

- Production uses a thin wrapper around `hidapi::HidDevice`.
- Unit tests inject an in-memory `MockTransport` pre-loaded with documented or captured response frames.
- This guarantees GitHub Actions verifies every bit-packing edge case on every PR.

## 3. Windows HIDAPI Pitfalls to Avoid

1. **Leading Report ID Byte (`0x00`):** On Windows, `hidapi::HidDevice::write()` requires the first byte to be the Report ID. For devices that do not use numbered reports (such as QMK/VIA Raw HID), prepend `0x00`, making a 32-byte payload a **33-byte** write slice.
2. **Always Use `read_timeout`:** Never call blocking `read()` on Windows HID handles — a disconnected wireless receiver or unresponsive interface can hang the thread indefinitely. Use `read_timeout(&mut buf, 500)`.
3. **Select the Right Interface by Usage Page:** Composite gaming peripherals expose 3–6 HID interfaces (boot keyboard, consumer media keys, vendor configuration). Always filter by `usage_page()` and `usage()`:
   - **QMK / VIA:** `usage_page == 0xFF60`, `usage == 0x61`
   - **Logitech HID++:** `usage_page == 0xFF00` (or `0xFF43` on some Bolt/Unifying receivers)
4. **Conflicting Vendor Software:** If G HUB, Synapse, or iCUE is running, Windows may deny opening the vendor HID interface exclusively. Surface clear, actionable `SdkError::DeviceBusy` messages telling the user which vendor background service may be holding the handle.

## 4. Reference Implementations in This Repo

- **QMK / VIA Raw HID:** `crates/ohc-protocol-via/src/protocol.rs`
- **Logitech HID++ 2.0:** `crates/ohc-protocol-hidpp/src/protocol.rs`
- **Windows WASAPI Audio:** `crates/ohc-audio-wasapi/src/windows_impl.rs`
