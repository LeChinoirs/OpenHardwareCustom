use chrono::Utc;
use ohc_sdk::{
    AudioInputCapability, AudioInputState, DeviceCapabilities, DeviceCategory, DeviceCommand,
    DeviceDescriptor, DeviceManifest, DeviceState, PacketDirection, PacketLogEntry, ProtocolDriver,
    ProtocolId, SdkError, SdkResult,
};
use parking_lot::Mutex;
use std::collections::BTreeMap;
use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
use windows::Win32::Foundation::BOOL;
use windows::Win32::Media::Audio::Endpoints::{IAudioEndpointVolume, IAudioMeterInformation};
use windows::Win32::Media::Audio::{
    eCapture, IMMDevice, IMMDeviceEnumerator, MMDeviceEnumerator, DEVICE_STATE_ACTIVE,
};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CLSCTX_ALL, COINIT_MULTITHREADED, STGM_READ,
};

pub struct WasapiDriver {
    logs: Mutex<Vec<PacketLogEntry>>,
    /// Maps `wasapi:<index>` or normalized device ID -> raw Windows endpoint ID string.
    endpoint_map: Mutex<BTreeMap<String, String>>,
    /// Local soft settings not exposed by generic WASAPI endpoints (monitoring, HPF flags).
    soft_state: Mutex<BTreeMap<String, AudioInputState>>,
}

impl Default for WasapiDriver {
    fn default() -> Self {
        Self::new()
    }
}

impl WasapiDriver {
    pub fn new() -> Self {
        Self {
            logs: Mutex::new(Vec::new()),
            endpoint_map: Mutex::new(BTreeMap::new()),
            soft_state: Mutex::new(BTreeMap::new()),
        }
    }

    fn init_com() {
        unsafe {
            // Ignore RPC_E_CHANGED_MODE if Tauri/WebView already initialized COM as STA.
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        }
    }

    fn create_enumerator() -> SdkResult<IMMDeviceEnumerator> {
        Self::init_com();
        unsafe {
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| SdkError::AudioIo(format!("MMDeviceEnumerator init failed: {e}")))
        }
    }

    fn open_endpoint(&self, device_id: &str) -> SdkResult<IMMDevice> {
        let raw_id = self
            .endpoint_map
            .lock()
            .get(device_id)
            .cloned()
            .ok_or_else(|| SdkError::DeviceNotFound(device_id.to_string()))?;

        let enumerator = Self::create_enumerator()?;
        let wide: Vec<u16> = raw_id.encode_utf16().chain(std::iter::once(0)).collect();
        unsafe {
            enumerator
                .GetDevice(windows::core::PCWSTR(wide.as_ptr()))
                .map_err(|e| SdkError::AudioIo(format!("WASAPI GetDevice failed: {e}")))
        }
    }

    fn push_log(&self, device_id: &str, summary: &str) {
        let mut guard = self.logs.lock();
        if guard.len() > 256 {
            guard.drain(0..64);
        }
        guard.push(PacketLogEntry {
            timestamp_ms: Utc::now().timestamp_millis(),
            device_id: device_id.to_string(),
            protocol: ProtocolId::Wasapi,
            direction: PacketDirection::Info,
            summary: summary.to_string(),
            hex_payload: "WASAPI/COM".into(),
        });
    }
}

impl ProtocolDriver for WasapiDriver {
    fn id(&self) -> ProtocolId {
        ProtocolId::Wasapi
    }

    fn name(&self) -> &'static str {
        "Windows WASAPI Capture"
    }

    fn enumerate(&self, manifests: &[DeviceManifest]) -> SdkResult<Vec<DeviceDescriptor>> {
        let enumerator = Self::create_enumerator()?;
        let mut descriptors = Vec::new();
        let mut endpoint_map = self.endpoint_map.lock();

        unsafe {
            let collection = enumerator
                .EnumAudioEndpoints(eCapture, DEVICE_STATE_ACTIVE)
                .map_err(|e| SdkError::AudioIo(format!("EnumAudioEndpoints failed: {e}")))?;

            let count = collection
                .GetCount()
                .map_err(|e| SdkError::AudioIo(format!("GetCount failed: {e}")))?;

            for i in 0..count {
                let Ok(device) = collection.Item(i) else {
                    continue;
                };

                let raw_id = match device.GetId() {
                    Ok(pwstr) => {
                        let s = pwstr.to_string().unwrap_or_default();
                        CoTaskMemFree(Some(pwstr.0 as *const core::ffi::c_void));
                        s
                    }
                    Err(_) => continue,
                };

                let friendly_name = device
                    .OpenPropertyStore(STGM_READ)
                    .and_then(|store| store.GetValue(&PKEY_Device_FriendlyName))
                    .map(|val| val.to_string())
                    .unwrap_or_else(|_| format!("Microphone #{i}"));

                let dev_id = format!("wasapi:{i}");
                endpoint_map.insert(dev_id.clone(), raw_id);

                let matched = manifests.iter().find(|m| {
                    m.category == DeviceCategory::Microphone
                        && m.audio_match
                            .as_ref()
                            .map(|am| {
                                am.name_contains.iter().any(|needle| {
                                    friendly_name
                                        .to_lowercase()
                                        .contains(&needle.to_lowercase())
                                })
                            })
                            .unwrap_or(false)
                });

                let (manifest_id, brand, model, capabilities) = if let Some(m) = matched {
                    (
                        Some(m.id.clone()),
                        m.brand.clone(),
                        friendly_name.clone(),
                        m.capabilities.clone(),
                    )
                } else {
                    (
                        None,
                        "Windows Audio".to_string(),
                        friendly_name,
                        DeviceCapabilities {
                            audio_input: Some(AudioInputCapability {
                                gain_range_db: [-36.0, 24.0],
                                has_mute: true,
                                has_monitoring: true,
                                has_vu_meter: true,
                                hardware_controls: Vec::new(),
                                polar_patterns: Vec::new(),
                            }),
                            ..Default::default()
                        },
                    )
                };

                descriptors.push(DeviceDescriptor {
                    id: dev_id,
                    manifest_id,
                    brand,
                    model,
                    category: DeviceCategory::Microphone,
                    protocol: ProtocolId::Wasapi,
                    vendor_id: None,
                    product_id: None,
                    connected: true,
                    is_virtual: false,
                    capabilities,
                    layout: None,
                });
            }
        }

        Ok(descriptors)
    }

    fn read_state(&self, device_id: &str) -> SdkResult<DeviceState> {
        let device = self.open_endpoint(device_id)?;

        let (gain_scalar, gain_db, muted) = unsafe {
            let vol: IAudioEndpointVolume = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| SdkError::AudioIo(format!("Activate IAudioEndpointVolume failed: {e}")))?;

            let scalar = vol.GetMasterVolumeLevelScalar().unwrap_or(0.75);
            let db = vol.GetMasterVolumeLevel().unwrap_or(0.0);
            let mute = vol.GetMute().map(|b| b.as_bool()).unwrap_or(false);
            (scalar, db, mute)
        };

        let soft = self
            .soft_state
            .lock()
            .get(device_id)
            .cloned()
            .unwrap_or(AudioInputState {
                gain_scalar,
                gain_db,
                muted,
                monitoring_level: 0.0,
                high_pass_filter: false,
                clipguard: false,
                polar_pattern: None,
                led_ring_enabled: true,
            });

        Ok(DeviceState {
            device_id: device_id.to_string(),
            active_onboard_slot: 0,
            onboard_dirty: false,
            battery: None,
            dpi_stages: None,
            active_dpi_stage: None,
            polling_rate_hz: None,
            mouse_buttons: None,
            active_layer: None,
            keymap: None,
            macros: None,
            lighting: None,
            audio_input: Some(AudioInputState {
                gain_scalar,
                gain_db,
                muted,
                ..soft
            }),
        })
    }

    fn apply_command(&self, device_id: &str, command: DeviceCommand) -> SdkResult<DeviceState> {
        let DeviceCommand::SetAudioInput {
            gain_scalar,
            muted,
            monitoring_level,
            high_pass_filter,
            clipguard,
            polar_pattern,
            led_ring_enabled,
        } = command
        else {
            return Err(SdkError::Unsupported(
                "WASAPI driver only supports SetAudioInput commands".into(),
            ));
        };

        let device = self.open_endpoint(device_id)?;
        unsafe {
            let vol: IAudioEndpointVolume = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| SdkError::AudioIo(format!("Activate IAudioEndpointVolume failed: {e}")))?;

            if let Some(gain) = gain_scalar {
                let clamped = gain.clamp(0.0, 1.0);
                vol.SetMasterVolumeLevelScalar(clamped, std::ptr::null())
                    .map_err(|e| SdkError::AudioIo(format!("SetMasterVolumeLevelScalar failed: {e}")))?;
                self.push_log(
                    device_id,
                    &format!("WASAPI SetMasterVolumeLevelScalar -> {:.0}%", clamped * 100.0),
                );
            }

            if let Some(is_muted) = muted {
                vol.SetMute(BOOL::from(is_muted), std::ptr::null())
                    .map_err(|e| SdkError::AudioIo(format!("SetMute failed: {e}")))?;
                self.push_log(device_id, &format!("WASAPI SetMute -> {is_muted}"));
            }
        }

        let mut current = self.read_state(device_id)?;
        if let Some(audio) = current.audio_input.as_mut() {
            if let Some(m) = monitoring_level {
                audio.monitoring_level = m.clamp(0.0, 1.0);
            }
            if let Some(hpf) = high_pass_filter {
                audio.high_pass_filter = hpf;
            }
            if let Some(cg) = clipguard {
                audio.clipguard = cg;
            }
            if let Some(pp) = polar_pattern {
                audio.polar_pattern = Some(pp);
            }
            if let Some(led) = led_ring_enabled {
                audio.led_ring_enabled = led;
            }
            self.soft_state
                .lock()
                .insert(device_id.to_string(), audio.clone());
        }

        Ok(current)
    }

    fn commit_onboard(&self, _device_id: &str) -> SdkResult<()> {
        Ok(())
    }

    fn read_audio_peak(&self, device_id: &str) -> SdkResult<Option<f32>> {
        let device = self.open_endpoint(device_id)?;
        let peak = unsafe {
            let meter: IAudioMeterInformation = device
                .Activate(CLSCTX_ALL, None)
                .map_err(|e| SdkError::AudioIo(format!("Activate IAudioMeterInformation failed: {e}")))?;
            meter.GetPeakValue().unwrap_or(0.0)
        };
        Ok(Some(peak.clamp(0.0, 1.0)))
    }

    fn drain_packet_logs(&self) -> Vec<PacketLogEntry> {
        let mut guard = self.logs.lock();
        std::mem::take(&mut *guard)
    }
}
