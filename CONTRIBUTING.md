# Contributing to OpenHardwareCustom

Thank you for helping replace bloated vendor software with a clean, open-source alternative!

There are three main ways to contribute:
1. **Add a device JSON manifest** (no Rust required — takes 5 minutes)
2. **Implement or extend a vendor protocol crate** (Rust)
3. **Improve the UI workbench, OS adapters, tests, or documentation** (TypeScript / Rust)

---

## 1. Adding a New Device Model (JSON Manifest)

If your keyboard, mouse, or microphone uses an already-supported protocol (`via`, `hidpp20`, `wasapi`, or `generic-hid`):

1. Find your device's USB **Vendor ID (VID)** and **Product ID (PID)** (in hex, e.g. `0x046D` / `0xC547`).
   - Inside OpenHardwareCustom, unrecognized connected HID devices display a **"Generate Starter Manifest"** button that pre-fills VID, PID, usage page, and capabilities.
2. Create a file at `devices/<brand>/<model-slug>.json` (lowercase kebab-case).
3. Follow `schemas/device.schema.json` for capabilities and optional interactive SVG layout metadata.
4. Run validation:
   ```bash
   npm run validate:devices
   ```
5. Open a PR using the **Device Manifest** checklist!

> Note: All files under `devices/` and `schemas/` are contributed under the dual **MIT / Apache-2.0** license so the broader open-source hardware ecosystem can benefit.

---

## 2. Adding a New Vendor Protocol (Rust Crate)

1. Read [docs/PROTOCOL_GUIDE.md](docs/PROTOCOL_GUIDE.md) and inspect `crates/ohc-sdk/src/lib.rs`.
2. Create a new workspace crate at `crates/ohc-protocol-<vendor>/` and add it to the root `Cargo.toml` workspace members.
3. Implement `ohc_sdk::ProtocolDriver` and whichever capability methods your hardware supports (`DpiConfig`, `PollingRate`, `Keymap`, `Lighting`, `AudioInput`, `Battery`).
4. **Always include unit tests for packet encoding/decoding** using captured/documented byte fixtures — contributors without physical hardware must be able to verify wire-format parsing in CI!
5. Register the driver in `crates/ohc-core/src/registry.rs`.

### Reverse-Engineering Ethics & Safety
- Never include proprietary vendor binaries, firmware blobs, or decompiled vendor source code in this repository.
- Document wire protocols from clean-room USB packet captures (Wireshark/USBPcap) or public open-source protocol documentation (QMK, Solaar, libratbag, OpenRGB).
- Never send undocumented flash/bootloader/firmware-update packets without explicit safety bounds and opt-in guards.

---

## 3. Running Checks Locally

```bash
# Frontend + schema validation + unit tests
npm install
npm run validate:devices
npm run typecheck
npm test
npm run build

# Rust workspace (requires rustup + MSVC on Windows)
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

---

## Code Style

- **English** for all code, comments, commit messages, issues, and UI strings (i18n is planned for V2).
- **Conventional Commits** (`feat:`, `fix:`, `docs:`, `device:`, `protocol:`, `chore:`).
- Keep UI components disciplined, accessible, and free of bloat — see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
