use std::collections::HashSet;

use windows_sys::Win32::Foundation::{HWND, LPARAM};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetWindowThreadProcessId, IsWindowVisible,
};

const KEEP_GOING: i32 = 1;

unsafe extern "system" fn note_owner(window: HWND, found: LPARAM) -> i32 {
    if unsafe { IsWindowVisible(window) } == 0 {
        return KEEP_GOING;
    }
    let mut pid = 0;
    if unsafe { GetWindowThreadProcessId(window, &mut pid) } == 0 {
        return KEEP_GOING;
    }
    let found = unsafe { &mut *(found as *mut HashSet<u32>) };
    found.insert(pid);
    KEEP_GOING
}

pub(crate) fn owners() -> Option<HashSet<u32>> {
    let mut found: HashSet<u32> = HashSet::new();
    let is_read = unsafe { EnumWindows(Some(note_owner), &raw mut found as LPARAM) } != 0;
    if !is_read {
        log::warn!(
            "[proc] open_windows_not_listed reason={}",
            std::io::Error::last_os_error()
        );
        return None;
    }
    Some(found)
}
