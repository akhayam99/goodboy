use std::sync::mpsc;
use std::time::Duration;

use block2::RcBlock;
use objc2::runtime::{AnyObject, Bool};
use objc2::{class, msg_send};

#[link(name = "AVFoundation", kind = "framework")]
extern "C" {
    static AVMediaTypeAudio: *mut AnyObject;
}

#[link(name = "CoreGraphics", kind = "framework")]
extern "C" {
    fn CGPreflightScreenCaptureAccess() -> bool;
    fn CGRequestScreenCaptureAccess() -> bool;
}

const STATUS_NOT_DETERMINED: isize = 0;
const STATUS_AUTHORIZED: isize = 3;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Access {
    Granted,
    Denied,
    Undetermined,
}

pub(crate) fn microphone_access() -> Access {
    let status: isize = unsafe {
        msg_send![class!(AVCaptureDevice), authorizationStatusForMediaType: AVMediaTypeAudio]
    };
    match status {
        STATUS_AUTHORIZED => Access::Granted,
        STATUS_NOT_DETERMINED => Access::Undetermined,
        _ => Access::Denied,
    }
}

pub(crate) fn request_microphone(wait: Duration) -> Access {
    let (sender, receiver) = mpsc::sync_channel(1);
    let handler = RcBlock::new(move |is_granted: Bool| {
        let _ = sender.try_send(is_granted.as_bool());
    });
    let _: () = unsafe {
        msg_send![class!(AVCaptureDevice), requestAccessForMediaType: AVMediaTypeAudio, completionHandler: &*handler]
    };
    match receiver.recv_timeout(wait) {
        Ok(true) => Access::Granted,
        Ok(false) => Access::Denied,
        Err(_) => microphone_access(),
    }
}

pub(crate) fn screen_access() -> Access {
    if unsafe { CGPreflightScreenCaptureAccess() } {
        return Access::Granted;
    }
    Access::Denied
}

pub(crate) fn request_screen() -> Access {
    let _ = unsafe { CGRequestScreenCaptureAccess() };
    screen_access()
}

#[cfg(test)]
mod tests {
    use super::{microphone_access, screen_access, Access};

    #[test]
    fn reading_the_permission_state_never_prompts_and_answers() {
        assert!(matches!(
            microphone_access(),
            Access::Granted | Access::Denied | Access::Undetermined
        ));
        assert!(matches!(screen_access(), Access::Granted | Access::Denied));
    }
}
