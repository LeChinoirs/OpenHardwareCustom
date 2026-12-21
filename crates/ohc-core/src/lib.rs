//! Core orchestration engine for OpenHardwareCustom.

pub mod hid_discovery;
pub mod profiles;
pub mod registry;
pub mod window_watcher;

pub use profiles::ProfileStore;
pub use registry::HardwareManager;
pub use window_watcher::{ActiveAppInfo, ForegroundWindowWatcher, SystemWindowWatcher};
