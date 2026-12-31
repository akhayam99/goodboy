#[cfg(target_os = "macos")]
fn composed_by_the_system(name: &str) -> Option<String> {
    use core_foundation_sys::base::{kCFAllocatorDefault, CFIndex, CFRelease, CFTypeRef};
    use core_foundation_sys::string::{
        kCFStringEncodingUTF8, kCFStringNormalizationFormC, CFStringCreateMutableCopy,
        CFStringCreateWithBytes, CFStringGetCString, CFStringGetLength,
        CFStringGetMaximumSizeForEncoding, CFStringNormalize,
    };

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

#[cfg(target_os = "macos")]
pub(crate) fn composed(name: &str) -> String {
    if name.is_ascii() || name.contains('\0') {
        return name.to_string();
    }
    composed_by_the_system(name).unwrap_or_else(|| name.to_string())
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn composed(name: &str) -> String {
    name.to_string()
}

pub(crate) fn is_composed_alike(left: &str, right: &str) -> bool {
    left == right || composed(left) == composed(right)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_accent_written_apart_is_one_name_on_a_mac_only() {
        for (joined, apart) in [
            ("Citt\u{e0}.md", "Citta\u{300}.md"),
            ("\u{c5}ngstr\u{f6}m", "A\u{30a}ngstro\u{308}m"),
            ("\u{ac00}", "\u{1100}\u{1161}"),
        ] {
            assert_eq!(is_composed_alike(joined, apart), cfg!(target_os = "macos"));
            assert!(is_composed_alike(apart, apart));
        }
    }

    #[test]
    fn another_letter_or_another_case_stays_another_name() {
        for (left, right) in [
            ("Citt\u{e0}.md", "Citta.md"),
            ("Citt\u{e0}.md", "CITTA\u{300}.md"),
            ("\u{fb01}g", "fig"),
            ("a\0\u{e0}", "a\0a\u{300}"),
        ] {
            assert!(!is_composed_alike(left, right), "{left:?} {right:?}");
        }
        assert_eq!(composed("ledger \u{1f436}.md"), "ledger \u{1f436}.md");
    }
}
