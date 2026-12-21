## Summary
<!-- Briefly describe what this PR adds or fixes. -->

## Type of Change
- [ ] New device JSON manifest (`devices/<brand>/<model>.json`)
- [ ] New or updated vendor protocol (`crates/ohc-protocol-*`)
- [ ] UI workbench feature / fix (`src/`)
- [ ] Core engine / OS adapter (`crates/ohc-core`, `crates/ohc-audio-wasapi`, `src-tauri/`)
- [ ] Documentation / CI

## Hardware Tested (if applicable)
- **Device Model:**
- **USB VID:PID:**
- **Operating System:**

## Checklist
- [ ] `npm run validate:devices` passes with zero errors
- [ ] `npm run typecheck && npm test && npm run build` pass
- [ ] `cargo test --workspace` passes (if Rust code was touched)
- [ ] No proprietary vendor binaries, blobs, or copyrighted code included
- [ ] Contributions under `devices/`, `schemas/`, or `crates/ohc-sdk/` comply with MIT / Apache-2.0 dual licensing
