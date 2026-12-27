use objc2::rc::Retained;
use objc2::runtime::{AnyObject, Bool};
use objc2::{class, msg_send};

#[link(name = "AppKit", kind = "framework")]
extern "C" {}

const NO_DOCK_NO_WINDOWS: isize = 2;

pub fn tell_macos_we_started() {
    unsafe {
        let app: Retained<AnyObject> = msg_send![class!(NSApplication), sharedApplication];
        let _: Bool = msg_send![&*app, setActivationPolicy: NO_DOCK_NO_WINDOWS];
        let _: () = msg_send![&*app, finishLaunching];
    }
}
