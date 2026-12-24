use std::ffi::{c_void, CStr};
use std::sync::OnceLock;

use core_foundation_sys::base::{kCFAllocatorDefault, CFRelease};
use core_foundation_sys::string::{kCFStringEncodingUTF8, CFStringCreateWithBytes, CFStringRef};

const SYSTEM_LIST: &CStr = c"_CFHostIsDomainTopLevel";
const KNOWN_SUFFIX: &str = "com";
const KNOWN_SITE: &str = "example.com";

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
        let found = unsafe { std::mem::transmute::<*mut c_void, IsTopLevel>(symbol) };
        let proven = proven(found);
        if proven.is_none() {
            log::warn!("[browser] public_suffix_list_unproven");
        }
        proven
    })
}

fn proven(is_top_level: IsTopLevel) -> Option<IsTopLevel> {
    let is_sane = says(is_top_level, KNOWN_SUFFIX) && !says(is_top_level, KNOWN_SITE);
    is_sane.then_some(is_top_level)
}

pub(crate) fn is_public_suffix(domain: &str) -> bool {
    let Some(is_top_level) = system_list() else {
        return true;
    };
    says(is_top_level, domain)
}

fn says(is_top_level: IsTopLevel, domain: &str) -> bool {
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

    unsafe extern "C" fn always(_name: CFStringRef) -> u8 {
        1
    }

    unsafe extern "C" fn never(_name: CFStringRef) -> u8 {
        0
    }

    #[test]
    fn a_list_that_answers_the_two_known_names_wrong_is_no_list() {
        assert!(proven(always).is_none());
        assert!(proven(never).is_none());
        let real = system_list().expect("this Mac ships the list");
        assert!(proven(real).is_some());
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
