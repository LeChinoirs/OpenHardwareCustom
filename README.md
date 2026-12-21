# OpenHardwareCustom

**One free, open-source, lightweight desktop configurator for keyboards, mice, and microphones across every brand.**

No vendor bloatware. No mandatory cloud accounts. No 600 MB background services eating RAM just to change your DPI or mic gain.

---

## Why OpenHardwareCustom?

Modern desk setups mix brands: a custom QMK/VIA keyboard, a Logitech wireless mouse, a USB/XLR microphone from Shure, Elgato, or HyperX. Each brand demands its own proprietary suite (G HUB, Synapse, iCUE, Wave Link, Armoury Crate) running resident background processes, telemetry, and conflicting USB handles.

**OpenHardwareCustom** unifies peripheral control into a single **hardware-grade** desktop application built with **Tauri v2**, **Rust**, and **React**:

- **Onboard-First Philosophy** — Write DPI, polling rate, keymaps, macros, and lighting directly to device onboard memory, then close the app (**0% RAM, 0% CPU**).
- **Optional Lightweight Tray Daemon** — Enable background mode only if you want automatic per-application profile switching or software macros.
- **Universal Microphone Control (V1)** — Instant Windows WASAPI control for *every* connected microphone (gain, mute, monitoring, real-time dBFS peak VU meter, per-mic profiles), with an extensible software DSP pipeline (EQ, Noise Gate, RNNoise) slated for V2.
- **Two-Layer Community Architecture** — Add a new hardware model in 5 minutes via a declarative JSON manifest (`devices/<brand>/<model>.json`), or implement a new vendor USB/HID protocol as an isolated Rust crate implementing `ohc-sdk`.
- **Built-in Demo Mode & Protocol Inspector** — Test every keyboard, mouse, and microphone workflow with simulated virtual devices and inspect live HID packets without owning every piece of hardware.

---

## Supported Protocols & Devices (V1)

| Category | Protocol / Backend | Status | Capabilities |
| :--- | :--- | :--- | :--- |
| **Microphones** | Windows WASAPI (`ohc-audio-wasapi`) | **V1 Ready** | All Windows capture devices: gain, mute, monitoring level, real-time peak VU meter, profiles |
| **Keyboards** | QMK / VIA Raw HID (`ohc-protocol-via`) | **V1 Ready** | Protocol probe, multi-layer keymap read/write (`0xFF60`), RGB Matrix control, EEPROM save |
| **Mice** | Logitech HID++ 2.0 (`ohc-protocol-hidpp`) | **V1 Ready** | Feature discovery (`0x0000`), Adjustable DPI (`0x2201`), Report Rate (`0x8060`/`0x8061`), Unified Battery (`0x1004`), Device Name (`0x0005`) |
| **All USB HID** | Generic HID Discovery (`ohc-core`) | **V1 Ready** | Real USB VID/PID enumeration, capability fallback UI, one-click starter JSON manifest export |
| **Demo / Dev** | Virtual Hardware (`ohc-driver-virtual`) | **V1 Ready** | Simulated 75% mechanical keyboard, wireless gaming mouse, and broadcast USB microphone |

See [docs/ROADMAP.md](docs/ROADMAP.md) for V2 plans (Linux `udev`/PipeWire, macOS IOKit/CoreAudio, software audio DSP, Razer/Corsair/Wooting drivers, OpenRGB bridge, and WASM plugins).

---

## Architecture Overview

```text
OpenHardwareCustom/
├── crates/
│   ├── ohc-sdk/              # Public traits, capability schemas & types (MIT / Apache-2.0)
│   ├── ohc-core/             # USB HID discovery, manifest registry, profile store, OS watcher
│   ├── ohc-audio-wasapi/     # Windows WASAPI microphone control & live peak metering
│   ├── ohc-protocol-via/     # QMK / VIA Raw HID protocol implementation
│   ├── ohc-protocol-hidpp/   # Logitech HID++ 2.0 wire protocol implementation
│   └── ohc-driver-virtual/   # Simulated keyboard, mouse & microphone for Demo Mode / CI
├── devices/                  # Community JSON hardware manifests (MIT / Apache-2.0)
├── schemas/                  # JSON Schema validating all device manifests & profiles
├── src-tauri/                # Tauri v2 desktop shell, IPC commands & optional system tray
├── src/                      # React + TypeScript + Vite + Tailwind CSS workbench UI
├── scripts/                  # Device manifest & schema validator tooling
└── docs/                     # Architecture, protocol guide & roadmap
```

Read the full technical blueprint in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Quick Start (Development)

### Prerequisites

- **Node.js** `>= 20` and `npm` (runs the full React workbench UI with built-in Demo Mode + JSON schema tests immediately)
- **Rust** (`rustup`, stable toolchain) + **Windows MSVC C++ Build Tools** (required only for compiling the native Tauri v2 desktop binary locally; GitHub Actions builds it automatically on `windows-latest`)

### Run the UI Workbench Immediately (Browser / Demo Mode)

```bash
npm install
npm run validate:devices   # Validate all JSON device manifests against schemas/device.schema.json
npm test                   # Run unit tests (schemas, keycodes, profile logic, UI bridge)
npm run dev                # Launch the interactive hardware workbench in your browser
```

When opened outside the native Tauri shell, the frontend automatically connects to an in-browser virtual hardware engine mirroring `ohc-driver-virtual`, so you can explore and develop the full UI without installing Rust first.

### Run the Full Native Desktop App (Tauri v2 + Rust)

```bash
npm run tauri:dev          # Launches native Rust HID/WASAPI backend + Tauri desktop window
npm run tauri:build        # Builds production Windows .msi / .exe installers
```

### Run Rust Workspace Checks & Protocol Unit Tests

```bash
cargo test --workspace
cargo clippy --workspace --all-targets
```

---

## Contributing New Hardware

You do **not** need to know Rust to add support for a keyboard, mouse, or microphone whose protocol is already implemented!

1. Plug in your device and open **Protocol Inspector → Export Starter JSON Manifest** inside OpenHardwareCustom (or copy an existing file in `devices/`).
2. Add your model under `devices/<brand>/<model>.json`.
3. Validate locally with `npm run validate:devices`.
4. Open a Pull Request!

Want to implement a new vendor USB/HID protocol (Razer, Corsair, SteelSeries, Wooting, Elgato, Shure)? Start with [docs/PROTOCOL_GUIDE.md](docs/PROTOCOL_GUIDE.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

---

## Licensing

OpenHardwareCustom uses a **dual licensing model** designed to protect the community application while keeping hardware knowledge maximally reusable:

- **Application & Desktop Shell** (`src/`, `src-tauri/`, `crates/ohc-core`, protocol drivers): licensed under **GNU GPLv3** ([LICENSE-GPL3](LICENSE-GPL3)).
- **Protocol SDK & Hardware Database** (`crates/ohc-sdk/`, `devices/`, `schemas/`): dual-licensed under **MIT** ([LICENSE-MIT](LICENSE-MIT)) or **Apache-2.0** ([LICENSE-APACHE](LICENSE-APACHE)), at your option.

This ensures no company can close-source the community app while allowing other open-source tools to freely reuse device definitions and capability schemas.
