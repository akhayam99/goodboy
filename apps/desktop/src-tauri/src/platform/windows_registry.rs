use std::ffi::OsString;
use std::os::windows::ffi::OsStringExt;

use windows_sys::Win32::Foundation::ERROR_SUCCESS;
use windows_sys::Win32::System::Registry::{
    RegGetValueW, HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ,
};

const OF_THE_PERSON: &str = "Environment";
const OF_THE_COMPUTER: &str = r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment";
const NAME: &str = "Path";
const OF_POWERSHELL: &str = r"Software\Microsoft\PowerShell\1\ShellIds\Microsoft.PowerShell";
const POLICY: &str = "ExecutionPolicy";

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain([0]).collect()
}

fn text_of(root: HKEY, key: &str, name: &str) -> Option<OsString> {
    let (key, name) = (wide(key), wide(name));
    let read = |into: *mut u16, bytes: &mut u32| unsafe {
        RegGetValueW(
            root,
            key.as_ptr(),
            name.as_ptr(),
            RRF_RT_REG_SZ,
            std::ptr::null_mut(),
            into.cast(),
            bytes,
        )
    };
    let mut bytes = 0;
    if read(std::ptr::null_mut(), &mut bytes) != ERROR_SUCCESS {
        return None;
    }
    let mut text = vec![0_u16; (bytes as usize).div_ceil(size_of::<u16>())];
    if read(text.as_mut_ptr(), &mut bytes) != ERROR_SUCCESS {
        return None;
    }
    let end = text
        .iter()
        .position(|unit| *unit == 0)
        .unwrap_or(text.len());
    Some(OsString::from_wide(&text[..end]))
}

pub(crate) fn paths() -> [OsString; 2] {
    [
        (HKEY_LOCAL_MACHINE, OF_THE_COMPUTER),
        (HKEY_CURRENT_USER, OF_THE_PERSON),
    ]
    .map(|(root, key)| text_of(root, key, NAME).unwrap_or_default())
}

pub(crate) fn has_script_policy() -> bool {
    [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE]
        .into_iter()
        .any(|root| text_of(root, OF_POWERSHELL, POLICY).is_some())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_path_of_the_computer_comes_with_its_names_filled_in() {
        let [computer, _] = paths();
        let folders: Vec<String> = std::env::split_paths(&computer)
            .map(|folder| folder.to_string_lossy().to_lowercase())
            .collect();

        assert!(folders.iter().any(|folder| folder.ends_with(r"\system32")));
        assert!(folders.iter().all(|folder| !folder.contains('%')));
    }

    #[test]
    fn a_name_that_is_not_there_is_no_answer() {
        assert_eq!(
            text_of(HKEY_CURRENT_USER, OF_THE_PERSON, "GoodboyHarborline"),
            None
        );
    }
}
