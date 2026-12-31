use core_foundation_sys::base::{kCFAllocatorDefault, CFIndex, CFRelease, CFTypeRef};
use core_foundation_sys::string::{
    kCFStringEncodingUTF8, kCFStringNormalizationFormC, CFStringCreateMutableCopy,
    CFStringCreateWithBytes, CFStringGetCString, CFStringGetLength,
    CFStringGetMaximumSizeForEncoding, CFStringNormalize,
};

pub(crate) fn composed_by_the_system(name: &str) -> Option<String> {
    let length = CFIndex::try_from(name.len()).ok()?;
    unsafe {
        let written = CFStringCreateWithBytes(
            kCFAllocatorDefault,
            name.as_ptr(),
            length,
            kCFStringEncodingUTF8,
            0,
        );
        if written.is_null() {
            return None;
        }
        let joined = CFStringCreateMutableCopy(kCFAllocatorDefault, 0, written);
        CFRelease(written as CFTypeRef);
        if joined.is_null() {
            return None;
        }
        CFStringNormalize(joined, kCFStringNormalizationFormC);
        let room =
            CFStringGetMaximumSizeForEncoding(CFStringGetLength(joined), kCFStringEncodingUTF8) + 1;
        let mut bytes = vec![0u8; usize::try_from(room).unwrap_or_default()];
        let is_read = CFStringGetCString(
            joined,
            bytes.as_mut_ptr().cast(),
            room,
            kCFStringEncodingUTF8,
        ) != 0;
        CFRelease(joined as CFTypeRef);
        if !is_read {
            return None;
        }
        let end = bytes.iter().position(|byte| *byte == 0)?;
        bytes.truncate(end);
        String::from_utf8(bytes).ok()
    }
}
