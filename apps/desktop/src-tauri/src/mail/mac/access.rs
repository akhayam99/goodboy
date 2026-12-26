use super::bridge::MacAccess;

const REFUSED: i32 = -1743;
const UNASKED: i32 = -1744;

#[cfg(target_os = "macos")]
mod apple_event {
    use std::ffi::c_void;

    const MAIL_ID: &[u8] = b"com.apple.mail";
    const BUNDLE_ID_KIND: u32 = u32::from_be_bytes(*b"bund");
    const ANY: u32 = u32::from_be_bytes(*b"****");

    #[repr(C, packed(2))]
    struct Descriptor {
        kind: u32,
        data: *mut c_void,
    }

    #[link(name = "CoreServices", kind = "framework")]
    extern "C" {
        fn AECreateDesc(
            kind: u32,
            data: *const c_void,
            size: isize,
            result: *mut Descriptor,
        ) -> i16;
        fn AEDisposeDesc(descriptor: *mut Descriptor) -> i16;
        fn AEDeterminePermissionToAutomateTarget(
            target: *const Descriptor,
            class: u32,
            id: u32,
            should_ask: u8,
        ) -> i32;
    }

    pub(super) fn quiet_status() -> Option<i32> {
        let mut target = Descriptor {
            kind: 0,
            data: std::ptr::null_mut(),
        };
        unsafe {
            let made = AECreateDesc(
                BUNDLE_ID_KIND,
                MAIL_ID.as_ptr().cast(),
                MAIL_ID.len() as isize,
                &raw mut target,
            );
            if made != 0 {
                return None;
            }
            let status = AEDeterminePermissionToAutomateTarget(&raw const target, ANY, ANY, 0);
            AEDisposeDesc(&raw mut target);
            Some(status)
        }
    }
}

#[cfg(not(target_os = "macos"))]
mod apple_event {
    pub(super) fn quiet_status() -> Option<i32> {
        None
    }
}

fn access_of(status: Option<i32>) -> MacAccess {
    match status {
        Some(0) => MacAccess::Ready,
        Some(REFUSED) => MacAccess::Denied,
        Some(UNASKED) => MacAccess::Unasked,
        Some(_) => MacAccess::Closed,
        None => MacAccess::Unsupported,
    }
}

pub(crate) fn mail_access() -> MacAccess {
    access_of(apple_event::quiet_status())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_answer_of_macos_has_one_meaning() {
        for (status, access) in [
            (Some(0), MacAccess::Ready),
            (Some(-1743), MacAccess::Denied),
            (Some(-1744), MacAccess::Unasked),
            (Some(-600), MacAccess::Closed),
            (None, MacAccess::Unsupported),
        ] {
            assert_eq!(access_of(status), access);
        }
    }
}
