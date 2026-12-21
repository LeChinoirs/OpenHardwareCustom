use crate::error::SdkResult;
use crate::manifest::DeviceManifest;
use crate::types::{DeviceCommand, DeviceDescriptor, DeviceState, PacketLogEntry, ProtocolId};

/// Unified contract implemented by every hardware protocol crate.
pub trait ProtocolDriver: Send + Sync {
    fn id(&self) -> ProtocolId;
    fn name(&self) -> &'static str;

    /// Enumerate devices currently reachable by this driver.
    fn enumerate(&self, manifests: &[DeviceManifest]) -> SdkResult<Vec<DeviceDescriptor>>;

    /// Read the current configuration state for a specific enumerated device ID.
    fn read_state(&self, device_id: &str) -> SdkResult<DeviceState>;

    /// Apply a strongly typed configuration mutation and return the updated state.
    fn apply_command(&self, device_id: &str, command: DeviceCommand) -> SdkResult<DeviceState>;

    /// Persist volatile RAM changes to the device's onboard EEPROM/flash if supported.
    fn commit_onboard(&self, device_id: &str) -> SdkResult<()>;

    /// Optional real-time audio input peak level (0.0..=1.0) for microphone drivers.
    fn read_audio_peak(&self, _device_id: &str) -> SdkResult<Option<f32>> {
        Ok(None)
    }

    /// Drain recent protocol packet traces for the live Protocol Inspector.
    fn drain_packet_logs(&self) -> Vec<PacketLogEntry> {
        Vec::new()
    }
}
