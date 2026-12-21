//! Persistent JSON profile storage (`%APPDATA%/OpenHardwareCustom/profiles/`).

use ohc_sdk::{Profile, SdkError, SdkResult};
use std::fs;
use std::path::PathBuf;

pub struct ProfileStore {
    root_dir: PathBuf,
}

impl ProfileStore {
    pub fn default_location() -> Self {
        let base = dirs::config_dir()
            .unwrap_or_else(|| PathBuf::from("."))
            .join("OpenHardwareCustom")
            .join("profiles");
        Self { root_dir: base }
    }

    pub fn with_dir(root_dir: PathBuf) -> Self {
        Self { root_dir }
    }

    pub fn list(&self) -> SdkResult<Vec<Profile>> {
        if !self.root_dir.exists() {
            return Ok(Vec::new());
        }
        let mut profiles = Vec::new();
        for entry in fs::read_dir(&self.root_dir).map_err(|e| SdkError::Storage(e.to_string()))? {
            let entry = entry.map_err(|e| SdkError::Storage(e.to_string()))?;
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) != Some("json") {
                continue;
            }
            if let Ok(profile) = fs::read_to_string(&path)
                .ok()
                .and_then(|raw| serde_json::from_str::<Profile>(&raw).ok())
                .ok_or(())
            {
                profiles.push(profile);
            }
        }
        profiles.sort_by(|a, b| a.name.cmp(&b.name));
        Ok(profiles)
    }

    pub fn save(&self, profile: &Profile) -> SdkResult<()> {
        fs::create_dir_all(&self.root_dir).map_err(|e| SdkError::Storage(e.to_string()))?;
        let safe_id: String = profile
            .id
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
            .collect();
        if safe_id.is_empty() {
            return Err(SdkError::InvalidParameter("Profile id is empty".into()));
        }
        let path = self.root_dir.join(format!("{safe_id}.json"));
        let json =
            serde_json::to_string_pretty(profile).map_err(|e| SdkError::Storage(e.to_string()))?;
        fs::write(path, json).map_err(|e| SdkError::Storage(e.to_string()))
    }

    pub fn delete(&self, profile_id: &str) -> SdkResult<()> {
        let safe_id: String = profile_id
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
            .collect();
        let path = self.root_dir.join(format!("{safe_id}.json"));
        if path.exists() {
            fs::remove_file(path).map_err(|e| SdkError::Storage(e.to_string()))?;
        }
        Ok(())
    }

    /// Finds the first saved profile whose `app_triggers` match the active executable name.
    pub fn find_for_executable(&self, executable_name: &str) -> SdkResult<Vec<Profile>> {
        let needle = executable_name.to_lowercase();
        let all = self.list()?;
        Ok(all
            .into_iter()
            .filter(|p| {
                p.app_triggers
                    .iter()
                    .any(|trigger| trigger.to_lowercase() == needle)
            })
            .collect())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ohc_sdk::DeviceState;

    #[test]
    fn saves_lists_and_matches_app_trigger_profiles() {
        let dir = std::env::temp_dir().join("ohc_profile_test");
        let _ = fs::remove_dir_all(&dir);
        let store = ProfileStore::with_dir(dir.clone());

        let profile = Profile {
            schema_version: "1.0".into(),
            id: "fps-competitive".into(),
            name: "FPS Competitive".into(),
            device_id: "virtual:bench-m1".into(),
            app_triggers: vec!["cs2.exe".into(), "VALORANT.exe".into()],
            created_at: "2026-12-21T00:00:00Z".into(),
            settings: DeviceState {
                device_id: "virtual:bench-m1".into(),
                active_onboard_slot: 1,
                onboard_dirty: false,
                battery: None,
                dpi_stages: None,
                active_dpi_stage: None,
                polling_rate_hz: Some(4000),
                mouse_buttons: None,
                active_layer: None,
                keymap: None,
                macros: None,
                lighting: None,
                audio_input: None,
            },
        };

        store.save(&profile).unwrap();
        let listed = store.list().unwrap();
        assert_eq!(listed.len(), 1);
        assert_eq!(store.find_for_executable("CS2.EXE").unwrap().len(), 1);

        store.delete("fps-competitive").unwrap();
        assert!(store.list().unwrap().is_empty());
        let _ = fs::remove_dir_all(&dir);
    }
}
