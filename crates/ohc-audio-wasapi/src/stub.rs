//! Non-Windows stub for `ohc-audio-wasapi` so workspace builds cleanly on Linux/macOS
//! while V2 PipeWire / CoreAudio backends are implemented.

use ohc_sdk::{
    DeviceCommand, DeviceDescriptor, DeviceManifest, DeviceState, ProtocolDriver, ProtocolId,
    SdkError, SdkResult,
};

#[derive(Default)]
pub struct WasapiDriver;

impl WasapiDriver {
    pub fn new() -> Self {
        Self
    }
}

impl ProtocolDriver for WasapiDriver {
    fn id(&self) -> ProtocolId {
        ProtocolId::Wasapi
    }

    fn name(&self) -> &'static str {
        "Audio Capture (Non-Windows Stub)"
    }

    fn enumerate(&self, _manifests: &[DeviceManifest]) -> SdkResult<Vec<DeviceDescriptor>> {
        Ok(Vec::new())
    }

    fn read_state(&self, device_id: &str) -> SdkResult<DeviceState> {
        Err(SdkError::DeviceNotFound(device_id.to_string()))
    }

    fn apply_command(&self, device_id: &str, _command: DeviceCommand) -> SdkResult<DeviceState> {
        Err(SdkError::DeviceNotFound(device_id.to_string()))
    }

    fn commit_onboard(&self, _device_id: &str) -> SdkResult<()> {
        Ok(())
    }
}
