use thiserror::Error;

pub type SdkResult<T> = Result<T, SdkError>;

#[derive(Debug, Error)]
pub enum SdkError {
    #[error("Device not found: {0}")]
    DeviceNotFound(String),

    #[error("Device interface is busy (another vendor app such as G HUB, Synapse, or iCUE may hold an exclusive lock): {0}")]
    DeviceBusy(String),

    #[error("Unsupported capability or command: {0}")]
    Unsupported(String),

    #[error("Invalid parameter: {0}")]
    InvalidParameter(String),

    #[error("HID I/O error: {0}")]
    HidIo(String),

    #[error("Audio backend error: {0}")]
    AudioIo(String),

    #[error("Protocol error: {0}")]
    Protocol(String),

    #[error("Storage error: {0}")]
    Storage(String),

    #[error("Manifest error: {0}")]
    Manifest(String),
}
