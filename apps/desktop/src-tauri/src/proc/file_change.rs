use std::fs::OpenOptions;
use std::os::windows::fs::OpenOptionsExt;
use std::os::windows::io::AsRawHandle;
use std::path::Path;

use windows_sys::Win32::Storage::FileSystem::{
    FileBasicInfo, GetFileInformationByHandle, GetFileInformationByHandleEx,
    BY_HANDLE_FILE_INFORMATION, FILE_BASIC_INFO, FILE_READ_ATTRIBUTES,
};

pub(crate) struct FileChange {
    pub time: i64,
    pub file_id: u64,
}

pub(crate) fn last_change_of(path: &Path) -> Option<FileChange> {
    let file = OpenOptions::new()
        .access_mode(FILE_READ_ATTRIBUTES)
        .open(path)
        .ok()?;
    let handle = file.as_raw_handle();
    let mut basic: FILE_BASIC_INFO = unsafe { std::mem::zeroed() };
    let mut whole: BY_HANDLE_FILE_INFORMATION = unsafe { std::mem::zeroed() };
    let has_both = unsafe {
        GetFileInformationByHandleEx(
            handle,
            FileBasicInfo,
            (&raw mut basic).cast(),
            std::mem::size_of::<FILE_BASIC_INFO>() as u32,
        ) != 0
            && GetFileInformationByHandle(handle, &mut whole) != 0
    };
    has_both.then(|| FileChange {
        time: basic.ChangeTime,
        file_id: (u64::from(whole.nFileIndexHigh) << 32) | u64::from(whole.nFileIndexLow),
    })
}
