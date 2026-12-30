use std::os::windows::ffi::OsStrExt;
use std::path::Path;

use windows_sys::Win32::Storage::FileSystem::GetBinaryTypeW;

pub(crate) fn is_native_binary(path: &Path) -> bool {
    let name: Vec<u16> = path.as_os_str().encode_wide().chain([0]).collect();
    let mut kind = 0;
    unsafe { GetBinaryTypeW(name.as_ptr(), &mut kind) != 0 }
}
