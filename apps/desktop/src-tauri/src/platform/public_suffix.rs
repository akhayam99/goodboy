use std::ffi::{c_void, CStr};
use std::sync::OnceLock;

use core_foundation_sys::base::{kCFAllocatorDefault, CFRelease};
use core_foundation_sys::string::{kCFStringEncodingUTF8, CFStringCreateWithBytes, CFStringRef};

const SYSTEM_LIST: &CStr = c"_CFHostIsDomainTopLevel";

type IsTopLevel = unsafe extern "C" fn(CFStringRef) -> u8;

#[link(name = "CFNetwork", kind = "framework")]
extern "C" {}

fn system_list() -> Option<IsTopLevel> {
    static FOUND: OnceLock<Option<IsTopLevel>> = OnceLock::new();
    *FOUND.get_or_init(|| {
        let symbol = unsafe { libc::dlsym(libc::RTLD_DEFAULT, SYSTEM_LIST.as_ptr()) };
        if symbol.is_null() {
            log::warn!("[browser] public_suffix_list_missing");
            return None;
        }
        Some(unsafe { std::mem::transmute::<*mut c_void, IsTopLevel>(symbol) })
    })
}

pub(crate) fn is_public_suffix(domain: &str) -> bool {
    let Some(is_top_level) = system_list() else {
        return true;
    };
    let name = unsafe {
        CFStringCreateWithBytes(
            kCFAllocatorDefault,
            domain.as_ptr(),
            domain.len() as isize,
            kCFStringEncodingUTF8,
            0,
        )
    };
    if name.is_null() {
        return true;
    }
    let is_top = unsafe { is_top_level(name) } != 0;
    unsafe { CFRelease(name.cast()) };
    is_top
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn this_mac_ships_the_list() {
        assert!(system_list().is_some());
    }

    #[test]
    fn a_public_suffix_is_one_and_a_site_under_it_is_not() {
        for suffix in ["com", "org", "co.uk", "com.au", "co.jp"] {
            assert!(is_public_suffix(suffix), "{suffix}");
        }
        for site in [
            "example.com",
            "example.co.uk",
            "login.example.com",
            "example.com.au",
        ] {
            assert!(!is_public_suffix(site), "{site}");
        }
    }
}
