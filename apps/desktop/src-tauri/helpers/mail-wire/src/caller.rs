use std::ffi::c_void;
use std::path::Path;
use std::ptr::{null, null_mut};

use core_foundation_sys::base::{kCFAllocatorDefault, CFRelease, CFTypeRef, OSStatus};
use core_foundation_sys::data::{CFDataCreate, CFDataGetBytePtr, CFDataGetLength, CFDataRef};
use core_foundation_sys::dictionary::{
    kCFTypeDictionaryKeyCallBacks, kCFTypeDictionaryValueCallBacks, CFDictionaryCreate,
    CFDictionaryGetValue, CFDictionaryRef,
};
use core_foundation_sys::number::{kCFNumberSInt32Type, CFNumberCreate};
use core_foundation_sys::string::{kCFStringEncodingUTF8, CFStringCreateWithBytes, CFStringRef};
use core_foundation_sys::url::{CFURLCreateFromFileSystemRepresentation, CFURLRef};

use crate::port::Token;

const STRICT: u32 = 1 << 4;
const ALL_ARCHITECTURES: u32 = 1;
const NESTED: u32 = 1 << 3;

#[link(name = "Security", kind = "framework")]
extern "C" {
    static kSecGuestAttributeAudit: CFStringRef;
    static kSecGuestAttributePid: CFStringRef;
    static kSecCodeInfoUnique: CFStringRef;
    fn SecCodeCopyGuestWithAttributes(
        host: CFTypeRef,
        attributes: CFDictionaryRef,
        flags: u32,
        guest: *mut CFTypeRef,
    ) -> OSStatus;
    fn SecCodeCheckValidity(code: CFTypeRef, flags: u32, rule: CFTypeRef) -> OSStatus;
    fn SecRequirementCreateWithString(
        text: CFStringRef,
        flags: u32,
        rule: *mut CFTypeRef,
    ) -> OSStatus;
    fn SecStaticCodeCreateWithPath(path: CFURLRef, flags: u32, code: *mut CFTypeRef) -> OSStatus;
    fn SecStaticCodeCheckValidity(code: CFTypeRef, flags: u32, rule: CFTypeRef) -> OSStatus;
    fn SecCodeCopySigningInformation(
        code: CFTypeRef,
        flags: u32,
        information: *mut CFDictionaryRef,
    ) -> OSStatus;
}

struct Owned(CFTypeRef);

impl Owned {
    fn new(found: CFTypeRef) -> Option<Self> {
        (!found.is_null()).then(|| Self(found))
    }
}

impl Drop for Owned {
    fn drop(&mut self) {
        unsafe { CFRelease(self.0) };
    }
}

fn text(value: &str) -> Option<Owned> {
    Owned::new(unsafe {
        CFStringCreateWithBytes(
            kCFAllocatorDefault,
            value.as_ptr(),
            value.len() as isize,
            kCFStringEncodingUTF8,
            0,
        )
        .cast()
    })
}

fn requirement(rule: &str) -> Option<Owned> {
    let rule = text(rule)?;
    let mut made: CFTypeRef = null();
    let status = unsafe { SecRequirementCreateWithString(rule.0.cast(), 0, &raw mut made) };
    (status == 0).then(|| Owned::new(made)).flatten()
}

fn guest(key: CFStringRef, value: &Owned) -> Option<Owned> {
    let mut key: *const c_void = key.cast();
    let mut value: *const c_void = value.0;
    let attributes = Owned::new(unsafe {
        CFDictionaryCreate(
            kCFAllocatorDefault,
            &raw mut key,
            &raw mut value,
            1,
            &raw const kCFTypeDictionaryKeyCallBacks,
            &raw const kCFTypeDictionaryValueCallBacks,
        )
        .cast()
    })?;
    let mut guest: CFTypeRef = null();
    let status =
        unsafe { SecCodeCopyGuestWithAttributes(null(), attributes.0.cast(), 0, &raw mut guest) };
    (status == 0).then(|| Owned::new(guest)).flatten()
}

fn running(token: &Token) -> Option<Owned> {
    let bytes = Owned::new(
        unsafe {
            CFDataCreate(
                kCFAllocatorDefault,
                std::ptr::from_ref(token).cast(),
                size_of::<Token>() as isize,
            )
        }
        .cast(),
    )?;
    guest(unsafe { kSecGuestAttributeAudit }, &bytes)
}

fn holds(code: Option<Owned>, rule: &str) -> bool {
    let (Some(code), Some(rule)) = (code, requirement(rule)) else {
        return false;
    };
    unsafe { SecCodeCheckValidity(code.0, 0, rule.0) == 0 }
}

pub fn is_program_of(pid: i32, rule: &str) -> bool {
    let number = Owned::new(
        unsafe {
            CFNumberCreate(
                kCFAllocatorDefault,
                kCFNumberSInt32Type,
                std::ptr::from_ref(&pid).cast(),
            )
        }
        .cast(),
    );
    let code = number.and_then(|number| guest(unsafe { kSecGuestAttributePid }, &number));
    holds(code, rule)
}

pub fn is_sent_by(token: &Token, rule: &str) -> bool {
    holds(running(token), rule)
}

fn on_disk(path: &Path) -> Option<Owned> {
    use std::os::unix::ffi::OsStrExt;
    let bytes = path.as_os_str().as_bytes();
    let url = Owned::new(unsafe {
        CFURLCreateFromFileSystemRepresentation(
            kCFAllocatorDefault,
            bytes.as_ptr(),
            bytes.len() as isize,
            1,
        )
        .cast()
    })?;
    let mut code: CFTypeRef = null();
    let status = unsafe { SecStaticCodeCreateWithPath(url.0.cast(), 0, &raw mut code) };
    (status == 0).then(|| Owned::new(code)).flatten()
}

pub fn is_signed_as(path: &Path, rule: &str) -> bool {
    let (Some(code), Some(rule)) = (on_disk(path), requirement(rule)) else {
        return false;
    };
    let flags = STRICT | ALL_ARCHITECTURES | NESTED;
    unsafe { SecStaticCodeCheckValidity(code.0, flags, rule.0) == 0 }
}

pub fn seal_of(path: &Path) -> Option<Vec<u8>> {
    let code = on_disk(path)?;
    let mut information: CFDictionaryRef = null_mut();
    let status = unsafe { SecCodeCopySigningInformation(code.0, 0, &raw mut information) };
    if status != 0 {
        return None;
    }
    let information = Owned::new(information.cast())?;
    let seal: CFDataRef =
        unsafe { CFDictionaryGetValue(information.0.cast(), kSecCodeInfoUnique.cast()) }.cast();
    if seal.is_null() {
        return None;
    }
    let length = usize::try_from(unsafe { CFDataGetLength(seal) }).ok()?;
    let bytes = unsafe { std::slice::from_raw_parts(CFDataGetBytePtr(seal), length) };
    Some(bytes.to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nothing_from_macos_is_nothing_to_release() {
        assert!(Owned::new(null()).is_none());
        assert!(text("anchor apple").is_some());
    }
}
