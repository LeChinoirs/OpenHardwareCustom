//! OpenHardwareCustom Protocol & Device SDK (MIT OR Apache-2.0).
//!
//! Defines the capability-driven data model, declarative JSON manifest types,
//! and unified `ProtocolDriver` trait implemented by every hardware backend.

pub mod error;
pub mod manifest;
pub mod traits;
pub mod types;

pub use error::{SdkError, SdkResult};
pub use manifest::{DeviceLayout, DeviceManifest, KeyLayoutItem, MouseButtonItem, UsbMatch};
pub use traits::ProtocolDriver;
pub use types::{
    AudioInputState, BatteryState, ChargingStatus, DeviceCapabilities, DeviceCategory,
    DeviceCommand, DeviceDescriptor, DeviceState, DpiStage, KeyBinding, LightingState, MacroSlot,
    MouseButtonBinding, PacketDirection, PacketLogEntry, Profile, ProtocolId,
};
