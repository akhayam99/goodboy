use std::os::windows::ffi::OsStrExt;
use std::path::Path;

use windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;

pub(crate) struct DiskSpace {
    pub free_bytes: u64,
    pub total_bytes: u64,
}

pub(crate) fn of(folder: &Path) -> Option<DiskSpace> {
    let folder: Vec<u16> = folder.as_os_str().encode_wide().chain([0]).collect();
    let mut space = DiskSpace {
        free_bytes: 0,
        total_bytes: 0,
    };
    let is_known = unsafe {
        GetDiskFreeSpaceExW(
            folder.as_ptr(),
            &mut space.free_bytes,
            &mut space.total_bytes,
            std::ptr::null_mut(),
        )
    } != 0;
    is_known.then_some(space)
}
