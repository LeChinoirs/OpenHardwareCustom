# OpenHardwareCustom — Roadmap

## V1 — Universal Foundation (Current Milestone)
- [x] Tauri v2 + Rust workspace architecture (`ohc-sdk`, `ohc-core`, protocol crates, Tauri shell)
- [x] Dual-layer extensibility: JSON device manifests (`schemas/device.schema.json`) + modular Rust protocol crates
- [x] **Onboard-First** workflow with optional lightweight system tray daemon & Windows foreground window auto-profile switching
- [x] **Microphones (Universal V1):** Windows WASAPI enumeration, gain, mute, monitoring control, real-time dBFS VU peak meter, per-mic profiles
- [x] **Keyboards (V1):** QMK / VIA Raw HID protocol (`0xFF60`) — protocol probe, multi-layer keymap read/write, RGB Matrix controls, EEPROM save
- [x] **Mice (V1):** Logitech HID++ 2.0 protocol (`0x046D`) — feature table resolution, Adjustable DPI (`0x2201`), Report Rate (`0x8060`/`0x8061`), Unified Battery (`0x1004`)
- [x] **Generic HID Discovery:** Real USB device listing + capability fallback UI + starter JSON manifest generator
- [x] **Demo Mode:** Virtual 75% keyboard, wireless gaming mouse, and broadcast USB microphone
- [x] **Hardware-Grade Minimalist UI:** Dark-first React/TS/Tailwind workbench with interactive SVG keyboard/mouse views, live VU meter, Profile Manager, and Protocol Packet Inspector
- [x] **CI / CD:** GitHub Actions validating JSON schemas, frontend tests/build, Rust clippy/tests, and Windows Tauri installer builds

---

## V2 — Cross-Platform, Software Audio DSP & Expanded Vendor Protocols
- [ ] **Linux Support:** `udev` rules generator, PipeWire/PulseAudio microphone backend, X11/Wayland active window detection, AppImage / Flatpak / `.deb` releases
- [ ] **macOS Support:** IOKit HID permissions helper, CoreAudio microphone backend, NSWorkspace active app watcher, signed `.dmg` releases
- [ ] **Software Microphone DSP Engine:**
  - Parametric EQ (biquad filter chain)
  - Noise Gate & Compressor / Limiter
  - AI Noise Suppression via `nnnoiseless` (Rust RNNoise port)
  - Windows APO / PipeWire virtual source integration
- [ ] **New Vendor Protocol Crates:**
  - `ohc-protocol-razer` (Razer USB HID — DPI, polling rate, Chroma RGB, battery)
  - `ohc-protocol-wooting` (Wooting Hall Effect — actuation point, Rapid Trigger, Tachyon mode)
  - `ohc-protocol-corsair` (Corsair Slipstream / CUE HID)
  - `ohc-protocol-steelseries` (SteelSeries GG HID)
  - `ohc-protocol-elgato` / `ohc-protocol-shure` (USB mic hardware HPF, gain, clipguard, LED rings)
- [ ] **Optional OpenRGB SDK Bridge:** Sync lighting across motherboards, RAM, fans, and peripherals via OpenRGB's local TCP SDK
- [ ] **Dynamic WASM Plugin Runtime:** Install community protocol plugins at runtime without recompiling the app
- [ ] **Internationalization (i18n):** Community translations (French, German, Spanish, Japanese, Chinese, etc.)

---

## V3 — Ecosystem & Community Tools
- [ ] Built-in community manifest registry browser (one-click download of newly merged device JSON files without waiting for an app release)
- [ ] Guided USB HID packet capture wizard (helps users record & anonymize Wireshark/USBPcap captures when requesting support for new hardware)
- [ ] Cloud-free encrypted profile sync (export to local Git repo / Syncthing folder)
