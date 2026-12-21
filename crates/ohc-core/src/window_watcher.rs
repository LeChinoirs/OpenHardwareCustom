//! OS-abstracted active foreground application watcher for optional auto-profile switching.

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ActiveAppInfo {
    pub executable: String,
    pub window_title: String,
}

pub trait ForegroundWindowWatcher: Send + Sync {
    fn active_application(&self) -> Option<ActiveAppInfo>;
}

#[derive(Default)]
pub struct SystemWindowWatcher;

impl SystemWindowWatcher {
    pub fn new() -> Self {
        Self
    }
}

#[cfg(windows)]
impl ForegroundWindowWatcher for SystemWindowWatcher {
    fn active_application(&self) -> Option<ActiveAppInfo> {
        use windows::core::PWSTR;
        use windows::Win32::Foundation::CloseHandle;
        use windows::Win32::System::Threading::{
            OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
            PROCESS_QUERY_LIMITED_INFORMATION,
        };
        use windows::Win32::UI::WindowsAndMessaging::{
            GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId,
        };

        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.0.is_null() {
                return None;
            }

            let mut title_buf = [0u16; 256];
            let title_len = GetWindowTextW(hwnd, &mut title_buf);
            let window_title = String::from_utf16_lossy(&title_buf[..title_len as usize]);

            let mut pid: u32 = 0;
            GetWindowThreadProcessId(hwnd, Some(&mut pid));
            if pid == 0 {
                return None;
            }

            let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) else {
                return None;
            };

            let mut path_buf = [0u16; 512];
            let mut size = path_buf.len() as u32;
            let ok = QueryFullProcessImageNameW(
                handle,
                PROCESS_NAME_WIN32,
                PWSTR(path_buf.as_mut_ptr()),
                &mut size,
            )
            .is_ok();
            let _ = CloseHandle(handle);

            if !ok || size == 0 {
                return None;
            }

            let full_path = String::from_utf16_lossy(&path_buf[..size as usize]);
            let executable = std::path::Path::new(&full_path)
                .file_name()
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or(full_path);

            Some(ActiveAppInfo {
                executable,
                window_title,
            })
        }
    }
}

#[cfg(not(windows))]
impl ForegroundWindowWatcher for SystemWindowWatcher {
    fn active_application(&self) -> Option<ActiveAppInfo> {
        None
    }
}
