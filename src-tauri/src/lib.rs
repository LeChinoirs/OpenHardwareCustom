//! OpenHardwareCustom Tauri v2 shell, IPC bridge, and optional Onboard-First tray daemon.

use ohc_core::{ForegroundWindowWatcher, HardwareManager, ProfileStore, SystemWindowWatcher};
use ohc_sdk::{DeviceCommand, DeviceDescriptor, DeviceState, PacketLogEntry, Profile};
use parking_lot::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{
    menu::{MenuBuilder, MenuItem},
    tray::TrayIconBuilder,
    Manager, State, WindowEvent,
};

struct AppState {
    hardware: HardwareManager,
    profiles: ProfileStore,
    window_watcher: SystemWindowWatcher,
    daemon_enabled: Arc<AtomicBool>,
    last_active_app: Mutex<Option<String>>,
}

#[tauri::command]
fn list_devices(state: State<'_, AppState>) -> Result<Vec<DeviceDescriptor>, String> {
    state.hardware.list_devices().map_err(|e| e.to_string())
}

#[tauri::command]
fn get_device_state(device_id: String, state: State<'_, AppState>) -> Result<DeviceState, String> {
    state
        .hardware
        .read_device_state(&device_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn apply_device_command(
    device_id: String,
    command: DeviceCommand,
    state: State<'_, AppState>,
) -> Result<DeviceState, String> {
    state
        .hardware
        .apply_command(&device_id, command)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn commit_onboard(device_id: String, state: State<'_, AppState>) -> Result<(), String> {
    state
        .hardware
        .commit_onboard(&device_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn get_audio_peak(device_id: String, state: State<'_, AppState>) -> Result<Option<f32>, String> {
    state
        .hardware
        .read_audio_peak(&device_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn set_demo_mode(enabled: bool, state: State<'_, AppState>) {
    state.hardware.set_demo_mode(enabled);
}

#[tauri::command]
fn get_demo_mode(state: State<'_, AppState>) -> bool {
    state.hardware.is_demo_mode()
}

#[tauri::command]
fn generate_starter_manifest(
    device_id: String,
    state: State<'_, AppState>,
) -> Result<String, String> {
    state
        .hardware
        .generate_starter_manifest(&device_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn get_packet_logs(state: State<'_, AppState>) -> Vec<PacketLogEntry> {
    state.hardware.packet_logs()
}

#[tauri::command]
fn clear_packet_logs(state: State<'_, AppState>) {
    state.hardware.clear_packet_logs();
}

#[tauri::command]
fn list_profiles(state: State<'_, AppState>) -> Result<Vec<Profile>, String> {
    state.profiles.list().map_err(|e| e.to_string())
}

#[tauri::command]
fn save_profile(profile: Profile, state: State<'_, AppState>) -> Result<(), String> {
    state.profiles.save(&profile).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_profile(profile_id: String, state: State<'_, AppState>) -> Result<(), String> {
    state
        .profiles
        .delete(&profile_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn set_daemon_mode(enabled: bool, state: State<'_, AppState>) {
    state.daemon_enabled.store(enabled, Ordering::SeqCst);
}

#[tauri::command]
fn get_daemon_mode(state: State<'_, AppState>) -> bool {
    state.daemon_enabled.load(Ordering::SeqCst)
}

#[tauri::command]
fn get_active_app(state: State<'_, AppState>) -> Option<String> {
    let current = state
        .window_watcher
        .active_application()
        .map(|info| info.executable);
    *state.last_active_app.lock() = current.clone();
    current
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let daemon_enabled = Arc::new(AtomicBool::new(false));
    let daemon_for_close = Arc::clone(&daemon_enabled);

    let app_state = AppState {
        hardware: HardwareManager::new(),
        profiles: ProfileStore::default_location(),
        window_watcher: SystemWindowWatcher::new(),
        daemon_enabled,
        last_active_app: Mutex::new(None),
    };

    tauri::Builder::default()
        .manage(app_state)
        .setup(|app| {
            let show_item =
                MenuItem::with_id(app, "show", "Open Workbench", true, None::<&str>)?;
            let quit_item =
                MenuItem::with_id(app, "quit", "Quit (0% Background)", true, None::<&str>)?;

            let menu = MenuBuilder::new(app)
                .item(&show_item)
                .separator()
                .item(&quit_item)
                .build()?;

            let mut tray_builder = TrayIconBuilder::with_id("ohc-tray")
                .menu(&menu)
                .tooltip("OpenHardwareCustom")
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "quit" => app.exit(0),
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    _ => {}
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _tray = tray_builder.build(app)?;

            Ok(())
        })
        .on_window_event(move |window, event| {
            // Onboard-First philosophy:
            // - When Tray Daemon is OFF (default), closing the window exits completely (0% RAM).
            // - When Tray Daemon is ON, closing hides to the system tray for auto-profile switching.
            if let WindowEvent::CloseRequested { api, .. } = event {
                let keep_in_tray = daemon_for_close.load(Ordering::SeqCst);
                if keep_in_tray {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            list_devices,
            get_device_state,
            apply_device_command,
            commit_onboard,
            get_audio_peak,
            set_demo_mode,
            get_demo_mode,
            generate_starter_manifest,
            get_packet_logs,
            clear_packet_logs,
            list_profiles,
            save_profile,
            delete_profile,
            set_daemon_mode,
            get_daemon_mode,
            get_active_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running OpenHardwareCustom");
}
