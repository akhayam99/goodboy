use std::ffi::c_void;

const MAIL: &[u8] = b"com.apple.mail";
const BUNDLE_ID: u32 = u32::from_be_bytes(*b"bund");
const ANY: u32 = u32::from_be_bytes(*b"****");
const NO_ANSWER: i32 = -1;

#[repr(C, packed(2))]
struct Descriptor {
    kind: u32,
    data: *mut c_void,
}

#[link(name = "CoreServices", kind = "framework")]
extern "C" {
    fn AECreateDesc(kind: u32, data: *const c_void, size: isize, result: *mut Descriptor) -> i16;
    fn AEDisposeDesc(descriptor: *mut Descriptor) -> i16;
    fn AEDeterminePermissionToAutomateTarget(
        target: *const Descriptor,
        class: u32,
        id: u32,
        should_ask: u8,
    ) -> i32;
}

pub fn quiet_status() -> i32 {
    let mut target = Descriptor {
        kind: 0,
        data: std::ptr::null_mut(),
    };
    unsafe {
        let made = AECreateDesc(
            BUNDLE_ID,
            MAIL.as_ptr().cast(),
            MAIL.len() as isize,
            &raw mut target,
        );
        if made != 0 {
            return NO_ANSWER;
        }
        let status = AEDeterminePermissionToAutomateTarget(&raw const target, ANY, ANY, 0);
        AEDisposeDesc(&raw mut target);
        status
    }
}
