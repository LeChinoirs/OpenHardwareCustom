# Security Policy

## Hardware & Safety Considerations

Because OpenHardwareCustom communicates directly with USB HID hardware and OS audio endpoints:

- **No Firmware Flashing in V1:** OpenHardwareCustom intentionally does not write to device bootloaders or firmware flash sectors. Configuration writes are restricted to documented runtime/EEPROM parameter registers (DPI, polling rate, keymap, lighting, gain).
- **Tauri v2 Capability Isolation:** The frontend webview runs with strict Tauri v2 capability permissions (`src-tauri/capabilities/default.json`) and cannot invoke arbitrary OS commands or access arbitrary files outside explicit IPC commands.
- **Input Bounds Validation:** All HID packet builders validate bounds (e.g., DPI min/max, layer/row/col indices, report length) before writing to a USB handle.

## Reporting a Vulnerability

If you discover a security vulnerability or a protocol bug that could cause hardware misconfiguration or unsafe USB writes:

1. **Do not** open a public GitHub issue with exploit details.
2. Use GitHub's **Private Vulnerability Reporting** (Security Advisories tab) or contact the maintainers directly.
3. Include steps to reproduce, affected device VID/PID (if hardware-specific), OS version, and log output from the Protocol Inspector.

We aim to acknowledge reports within 48 hours and release a fix as rapidly as possible.
