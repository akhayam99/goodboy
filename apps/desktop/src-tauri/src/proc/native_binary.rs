use std::os::windows::ffi::OsStrExt;
use std::path::Path;

#[link(name = "kernel32")]
extern "system" {
    fn GetBinaryTypeW(application_name: *const u16, binary_type: *mut u32) -> i32;
}

pub(crate) fn is_native_binary(path: &Path) -> bool {
    let wide: Vec<u16> = path
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut kind: u32 = 0;
    unsafe { GetBinaryTypeW(wide.as_ptr(), &mut kind) != 0 }
}
