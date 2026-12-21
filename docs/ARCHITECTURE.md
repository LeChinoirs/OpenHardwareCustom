# OpenHardwareCustom — Architecture Specification

## 1. Design Philosophy

OpenHardwareCustom is engineered around four strict principles:

1. **Onboard-First, Zero Bloat** — Configuration writes go directly to device EEPROM/onboard memory (or OS-native mixer controls) whenever hardware supports it. Closing the window terminates the process (**0% RAM / 0% CPU**). Background execution is strictly opt-in via a lightweight system tray daemon used only for per-application auto-profile switching and software macros.
2. **Capabilities Over Brand Silos** — The frontend never hardcodes "if brand == Logitech". Instead, every backend driver reports a normalized `DeviceDescriptor` and `DeviceState` composed of orthogonal capabilities (`dpi`, `polling_rate`, `keymap`, `lighting`, `audio_input`, `battery`, `onboard_profiles`).
3. **Two-Layer Extensibility** —
   - **Data Layer (JSON Manifests)** under `devices/<brand>/<model>.json` describes USB VID/PID, protocol binding, physical key/button coordinates, and capability bounds. Anyone can add a new model without writing Rust.
   - **Protocol Layer (Rust Crates)** under `crates/ohc-protocol-*` implements wire communication against `ohc-sdk` traits. Each protocol is isolated, unit-tested with byte fixtures, and designed to support dynamic WASM plugins in V2.
4. **OS Abstraction From Day One** — V1 targets Windows (`hidapi` Win32 HID, WASAPI audio, Win32 foreground window watcher). Platform-specific code is strictly encapsulated behind OS traits so Linux (`udev`, PipeWire, X11/Wayland) and macOS (IOKit, CoreAudio, NSWorkspace) drop in cleanly without refactoring core logic or UI.

---

## 2. System Topology

```mermaid
flowchart TB
  subgraph UI["Frontend Workbench (React + TypeScript + Tailwind)"]
    Sidebar["Device Rail (Keyboards / Mice / Mics)"]
    Stage["Interactive SVG Views + Capability Fallback"]
    Inspector["Live Protocol Packet Inspector"]
    Bridge["Transport Bridge (Tauri IPC / Browser Demo Fallback)"]
  end

  subgraph Shell["Tauri v2 Desktop Shell (src-tauri)"]
    IPC["Tauri Commands & Events"]
    Tray["Optional System Tray Daemon"]
  end

  subgraph Core["Rust Engine (crates/ohc-core)"]
    Registry["Driver Registry & Manifest Index"]
    Profiles["JSON Profile Store & Auto-Switch Engine"]
    OsAdapter["OS Traits (WindowWatcher, Hotplug)"]
  end

  subgraph Drivers["Modular Protocol & Device Crates (ohc-sdk)"]
    WASAPI["ohc-audio-wasapi\n(All Windows Mics)"]
    VIA["ohc-protocol-via\n(QMK / VIA 0xFF60)"]
    HIDPP["ohc-protocol-hidpp\n(Logitech HID++ 2.0)"]
    Virtual["ohc-driver-virtual\n(Demo Hardware)"]
  end

  UI --> Bridge
  Bridge -->|Desktop| IPC
  IPC --> Core
  Tray --> Core
  Core --> WASAPI
  Core --> VIA
  Core --> HIDPP
  Core --> Virtual
```

---

## 3. Crate Responsibilities

### `crates/ohc-sdk` *(MIT / Apache-2.0)*
Zero-bloat shared domain model and trait contracts:
- `DeviceCategory`: `Keyboard`, `Mouse`, `Microphone`
- `ProtocolId`: `Via`, `Hidpp20`, `Wasapi`, `GenericHid`, `Virtual`
- `DeviceCapabilities`: declarative capability flags & ranges (`DpiCapability`, `PollingRateCapability`, `KeymapCapability`, `LightingCapability`, `AudioInputCapability`, `BatteryCapability`, `OnboardMemoryCapability`)
- `DeviceManifest`: deserialized schema matching `schemas/device.schema.json` (includes optional interactive SVG `KeyLayout` / `MouseButtonLayout`)
- `DeviceState` & `DeviceCommand`: uniform state snapshot and strongly typed mutation commands
- `ProtocolDriver` trait: `probe()`, `enumerate()`, `read_state()`, `apply_command()`, `commit_onboard()`
- `PacketLogEntry`: structured TX/RX hex frame trace surfaced to the UI Protocol Inspector

### `crates/ohc-core` *(GPL-3.0)*
- Loads embedded & user-supplied JSON manifests from `devices/`.
- Orchestrates enumeration across all registered `ProtocolDriver` implementations (deduplicating real USB HID devices matched by specialized protocol drivers vs generic HID fallback).
- Manages persistent user profiles (`%APPDATA%/OpenHardwareCustom/profiles/*.json`) with JSON import/export and application-to-profile rules.
- Implements `ForegroundWindowWatcher` trait (Windows implementation via `GetForegroundWindow` + `QueryFullProcessImageNameW`).

### `crates/ohc-audio-wasapi` *(GPL-3.0)*
- Enumerates all active Windows capture endpoints (`eCapture`, `DEVICE_STATE_ACTIVE`) using Microsoft's official `windows` crate (`IMMDeviceEnumerator`, `IPropertyStore`, `PKEY_Device_FriendlyName`).
- Controls master input gain scalar & dB range and mute state via `IAudioEndpointVolume`.
- Reads hardware-accelerated real-time peak meter values (`0.0..=1.0`, converted to dBFS) via `IAudioMeterInformation::GetPeakValue`.
- Cleanly gated with `#[cfg(target_os = "windows")]` plus non-Windows stubs for cross-platform compilation.

### `crates/ohc-protocol-via` *(GPL-3.0)*
- Targets QMK/VIA keyboards exposing USB Raw HID Usage Page `0xFF60`, Usage `0x61` (32-byte payload, 33-byte write buffer with report ID `0x00`).
- Implements VIA Protocol v3 commands:
  - `0x01` (`id_get_protocol_version`)
  - `0x04` / `0x05` (`id_dynamic_keymap_get_keycode` / `set_keycode`)
  - `0x07` / `0x08` / `0x09` (`id_custom_set_value` / `get_value` / `save` for QMK RGB Matrix channel `0x03`)
  - `0x11` (`id_dynamic_keymap_get_layer_count`)
- Includes a bidirectional QMK 16-bit keycode lookup table (`KC_A`..`KC_Z`, modifiers, media keys, `MO(layer)`).

### `crates/ohc-protocol-hidpp` *(GPL-3.0)*
- Targets Logitech devices (`VID 0x046D`) on HID++ Usage Page `0xFF00`.
- Supports Short (`0x10`, 7 bytes) and Long (`0x11`, 20 bytes) HID++ 2.0 frames with dynamic feature index resolution via Root `0x0000`.
- Implements:
  - `0x0005` Device Name
  - `0x1004` Unified Battery (with `0x1000` legacy fallback)
  - `0x2201` Adjustable DPI (including `0xE000 | step` range list decoding)
  - `0x8060` Report Rate & `0x8061` Extended Adjustable Report Rate (up to 8000 Hz)
- Includes clean mock transport trait (`HidppTransport`) so every packet encoder/decoder is unit-tested in CI without hardware attached.

### `crates/ohc-driver-virtual` *(GPL-3.0)*
- Provides realistic simulated hardware for **Demo Mode** and automated testing:
  - Virtual 75% Mechanical Keyboard (QMK/VIA compatible, 4 layers, per-key RGB preview)
  - Virtual Wireless Gaming Mouse (HID++ 2.0 compatible, 5 DPI stages, 125–4000 Hz polling, 84% battery, 6 programmable buttons)
  - Virtual Broadcast USB Microphone (WASAPI + hardware HPF/polar pattern/LED ring, animated live peak meter simulation)

---

## 4. Dual Transport Bridge (Desktop + Instant Browser Preview)

The React workbench communicates through `src/lib/hardwareBridge.ts`:
- Inside the native **Tauri v2** window (`window.__TAURI_INTERNALS__` present), all operations invoke Rust commands (`list_devices`, `get_device_state`, `apply_device_command`, `commit_onboard`, `get_audio_peak`, `list_profiles`, `save_profile`, `set_daemon_mode`, `get_packet_log`).
- Outside Tauri (e.g., `npm run dev` in a browser during UI development or documentation demos), the bridge seamlessly switches to an in-browser TypeScript simulation engine backed by the exact same `devices/*.json` manifests and schemas, emitting realistic protocol traces in the live Packet Inspector.

---

## 5. Security & Safety Boundaries

- **No Firmware Flashing:** Protocol crates explicitly omit bootloader/DFU commands in V1.
- **Tauri v2 Capabilities:** `src-tauri/capabilities/default.json` grants only minimal window, event, and tray permissions.
- **Strict JSON Schema Validation:** All manifests in `devices/` are validated against `schemas/device.schema.json` in CI before merge.
