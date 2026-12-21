# OpenHardwareCustom

**One free, open-source, lightweight desktop configurator for keyboards, mice, and microphones across every brand.**

[![CI](https://github.com/LeChinoirs/OpenHardwareCustom/actions/workflows/ci.yml/badge.svg)](https://github.com/LeChinoirs/OpenHardwareCustom/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-F59E0B?style=flat)](https://lechinoirs.github.io/OpenHardwareCustom/)
[![Latest Release](https://img.shields.io/github/v/release/LeChinoirs/OpenHardwareCustom?color=22C55E)](https://github.com/LeChinoirs/OpenHardwareCustom/releases/latest)
[![License: GPLv3 + MIT/Apache-2.0](https://img.shields.io/badge/License-GPLv3%20%2F%20MIT-blue.svg)](LICENSE-GPL3)
[![Good First Issues](https://img.shields.io/github/issues/LeChinoirs/OpenHardwareCustom/good%20first%20issue?color=38BDF8)](https://github.com/LeChinoirs/OpenHardwareCustom/issues?q=is%3Aopen+label%3A%22good+first+issue%22)

No vendor bloatware. No mandatory cloud accounts. No 600 MB background services eating RAM just to change your DPI, remap a key, or adjust your microphone gain.

> **[Try the Live Interactive Demo in your browser →](https://lechinoirs.github.io/OpenHardwareCustom/)** &nbsp;|&nbsp; **[Download Windows Installer (.msi / .exe) →](https://github.com/LeChinoirs/OpenHardwareCustom/releases/latest)**

---

## Workbench Showcase

### Interactive Keyboard Deck (QMK / VIA Raw HID — Layers, Keymap, RGB Matrix & Macros)
![OpenHardwareCustom Keyboard Workbench](docs/assets/workbench-keyboard.png)

### Mouse Calibration & Onboard Memory (Logitech HID++ 2.0 — DPI Stages, up to 8000 Hz Polling, Battery)
![OpenHardwareCustom Mouse Workbench](docs/assets/workbench-mouse.png)

### Universal Microphone Channel Strip & Live Protocol Packet Inspector (Windows WASAPI Peak VU Meter)
![OpenHardwareCustom Microphone Workbench and Protocol Inspector](docs/assets/workbench-microphone.png)

---

## Why OpenHardwareCustom?

Modern desk setups mix brands: a custom QMK/VIA keyboard, a Logitech wireless mouse, a USB/XLR microphone from Shure, Elgato, or HyperX. Each brand demands its own proprietary suite (G HUB, Synapse, iCUE, Wave Link, Armoury Crate) running resident background processes, telemetry, and conflicting USB handles.

**OpenHardwareCustom** unifies peripheral control into a single **hardware-grade** desktop application built with **Tauri v2**, **Rust**, and **React**:

- **Onboard-First Philosophy** — Write DPI, polling rate, keymaps, macros, and lighting directly to device onboard memory, then close the app (**0% RAM, 0% CPU**).
- **Optional Lightweight Tray Daemon** — Enable background mode only if you want automatic per-application profile switching or software macros.
- **Universal Microphone Control (V1)** — Instant Windows WASAPI control for *every* connected microphone (gain, mute, monitoring, real-time 40-segment dBFS peak VU meter, per-mic profiles), with an extensible software DSP pipeline (EQ, Noise Gate, RNNoise) slated for V2.
- **Two-Layer Community Architecture** — Add a new hardware model in 5 minutes via a declarative JSON manifest (`devices/<brand>/<model>.json`), or implement a new vendor USB/HID protocol as an isolated Rust crate implementing `ohc-sdk`.
- **Built-in Demo Mode & Live Protocol Inspector** — Test every keyboard, mouse, and microphone workflow with simulated virtual devices, inspect live TX/RX hex frames, and generate starter JSON manifests for unmapped USB HID peripherals in one click.

---

## Supported Protocols & Devices (V1)

| Category | Protocol / Backend | Status | Capabilities |
| :--- | :--- | :--- | :--- |
| **Microphones** | Windows WASAPI (`ohc-audio-wasapi`) | **V1 Ready** | All Windows capture devices: gain, mute, monitoring level, real-time peak VU meter, profiles |
| **Keyboards** | QMK / VIA Raw HID (`ohc-protocol-via`) | **V1 Ready** | Protocol probe, multi-layer keymap read/write (`0xFF60`), RGB Matrix control, EEPROM save |
| **Mice** | Logitech HID++ 2.0 (`ohc-protocol-hidpp`) | **V1 Ready** | Feature discovery (`0x0000`), Adjustable DPI (`0x2201`), Report Rate (`0x8060`/`0x8061`), Unified Battery (`0x1004`), Device Name (`0x0005`) |
| **All USB HID** | Generic HID Discovery (`ohc-core`) | **V1 Ready** | Real USB VID/PID enumeration, capability fallback UI, one-click starter JSON manifest export |
| **Demo / Dev** | Virtual Hardware (`ohc-driver-virtual`) | **V1 Ready** | Simulated 75% mechanical keyboard, wireless gaming mouse, and broadcast USB microphone |

---

## Help Wanted — Top Brands & Features

Want to help replace proprietary peripheral software? Pick an open issue and jump in:

| Area | Target | Difficulty | Issue |
| :--- | :--- | :--- | :--- |
| **Device Manifest (JSON)** | Logitech G Pro X Superlight (Gen 1) | Good First Issue (No Rust) | [#1](https://github.com/LeChinoirs/OpenHardwareCustom/issues/1) |
| **Device Manifest (JSON)** | Keychron K2 Pro / V1 (QMK/VIA) | Good First Issue (No Rust) | [#2](https://github.com/LeChinoirs/OpenHardwareCustom/issues/2) |
| **Device Manifest (JSON)** | Logitech MX Master 3S | Good First Issue (No Rust) | [#3](https://github.com/LeChinoirs/OpenHardwareCustom/issues/3) |
| **Device Manifest (JSON)** | HyperX QuadCast S / SoloCast | Good First Issue (No Rust) | [#4](https://github.com/LeChinoirs/OpenHardwareCustom/issues/4) |
| **Protocol Crate (Rust)** | Razer USB HID (`ohc-protocol-razer`) | Help Wanted | [#5](https://github.com/LeChinoirs/OpenHardwareCustom/issues/5) |
| **Protocol Crate (Rust)** | Wooting Hall Effect (`ohc-protocol-wooting`) | Help Wanted | [#6](https://github.com/LeChinoirs/OpenHardwareCustom/issues/6) |
| **Protocol Crate (Rust)** | Corsair USB HID (`ohc-protocol-corsair`) | Help Wanted | [#7](https://github.com/LeChinoirs/OpenHardwareCustom/issues/7) |
| **Protocol Crate (Rust)** | SteelSeries HID (`ohc-protocol-steelseries`) | Help Wanted | [#8](https://github.com/LeChinoirs/OpenHardwareCustom/issues/8) |
| **Audio Hardware HID** | Elgato Wave:3 & Shure MV7+ HID Controls | Help Wanted | [#9](https://github.com/LeChinoirs/OpenHardwareCustom/issues/9) |
| **Platform (V2)** | Linux `udev` + PipeWire + AppImage | Help Wanted | [#10](https://github.com/LeChinoirs/OpenHardwareCustom/issues/10) |
| **Audio DSP (V2)** | Parametric EQ, Noise Gate & RNNoise | Help Wanted | [#11](https://github.com/LeChinoirs/OpenHardwareCustom/issues/11) |
| **Ecosystem (V2)** | Optional OpenRGB SDK Bridge | Good First Issue | [#12](https://github.com/LeChinoirs/OpenHardwareCustom/issues/12) |

Have another brand you want supported? Vote or propose it in **[GitHub Discussions](https://github.com/LeChinoirs/OpenHardwareCustom/discussions)** or open a **[Device Support Request](https://github.com/LeChinoirs/OpenHardwareCustom/issues/new/choose)**.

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
├── scripts/                  # Device manifest validator & icon generator
└── docs/                     # Architecture, protocol guide, screenshots & roadmap
```

Read the full technical blueprint in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/ROADMAP.md](docs/ROADMAP.md).

---

## Quick Start (Development)

### Prerequisites

- **Node.js** `>= 20` and `npm` (runs the full React workbench UI with built-in Demo Mode + JSON schema tests immediately)
- **Rust** (`rustup`, stable toolchain) + **Windows MSVC C++ Build Tools** (required only for compiling the native Tauri v2 desktop binary locally; GitHub Actions builds installers automatically on `windows-latest`)

### Run the UI Workbench Immediately (Browser / Demo Mode)

```bash
npm install
npm run validate:devices   # Validate all JSON device manifests against schemas/device.schema.json
npm test                   # Run unit tests (schemas, keycodes, profile logic, UI bridge)
npm run dev                # Launch the interactive hardware workbench in your browser
```

### Run the Full Native Desktop App (Tauri v2 + Rust)

```bash
npm run tauri:dev          # Launches native Rust HID/WASAPI backend + Tauri desktop window
npm run tauri:build        # Builds production Windows .msi / .exe installers
cargo test --workspace     # Runs Rust protocol & core engine unit tests
```

---

## Licensing

OpenHardwareCustom uses a **dual licensing model** designed to protect the community application while keeping hardware knowledge maximally reusable:

- **Application & Desktop Shell** (`src/`, `src-tauri/`, `crates/ohc-core`, protocol drivers): licensed under **GNU GPLv3** ([LICENSE-GPL3](LICENSE-GPL3)).
- **Protocol SDK & Hardware Database** (`crates/ohc-sdk/`, `devices/`, `schemas/`): dual-licensed under **MIT** ([LICENSE-MIT](LICENSE-MIT)) or **Apache-2.0** ([LICENSE-APACHE](LICENSE-APACHE)), at your option.
