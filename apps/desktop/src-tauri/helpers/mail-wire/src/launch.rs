use std::ffi::CString;
use std::os::unix::ffi::OsStrExt;
use std::path::Path;
use std::sync::mpsc;
use std::time::Duration;

use block2::RcBlock;
use objc2::rc::{autoreleasepool, Retained};
use objc2::runtime::{AnyObject, Bool};
use objc2::{class, msg_send};

#[link(name = "AppKit", kind = "framework")]
extern "C" {}

const START_WAIT: Duration = Duration::from_secs(20);

fn string(bytes: &[u8]) -> Option<Retained<AnyObject>> {
    let value = CString::new(bytes).ok()?;
    unsafe { msg_send![class!(NSString), stringWithUTF8String: value.as_ptr()] }
}

fn settings(argument: &str) -> Option<Retained<AnyObject>> {
    let made: Option<Retained<AnyObject>> =
        unsafe { msg_send![class!(NSWorkspaceOpenConfiguration), configuration] };
    let made = made?;
    let argument = string(argument.as_bytes())?;
    let arguments: Option<Retained<AnyObject>> =
        unsafe { msg_send![class!(NSArray), arrayWithObject: &*argument] };
    let arguments = arguments?;
    unsafe {
        let _: () = msg_send![&*made, setArguments: &*arguments];
        let _: () = msg_send![&*made, setActivates: Bool::NO];
        let _: () = msg_send![&*made, setAddsToRecentItems: Bool::NO];
        let _: () = msg_send![&*made, setCreatesNewApplicationInstance: Bool::YES];
        let _: () = msg_send![&*made, setAllowsRunningApplicationSubstitution: Bool::NO];
        let _: () = msg_send![&*made, setPromptsUserIfNeeded: Bool::NO];
    }
    Some(made)
}

pub fn start(app: &Path, argument: &str) -> Option<i32> {
    let (sender, receiver) = mpsc::sync_channel(1);
    autoreleasepool(|_| {
        let path = string(app.as_os_str().as_bytes())?;
        let url: Option<Retained<AnyObject>> =
            unsafe { msg_send![class!(NSURL), fileURLWithPath: &*path, isDirectory: Bool::YES] };
        let url = url?;
        let settings = settings(argument)?;
        let done = RcBlock::new(move |started: *mut AnyObject, _error: *mut AnyObject| {
            let pid: i32 = match started.is_null() {
                true => 0,
                false => unsafe { msg_send![&*started, processIdentifier] },
            };
            let _ = sender.try_send(pid);
        });
        unsafe {
            let workspace: Retained<AnyObject> = msg_send![class!(NSWorkspace), sharedWorkspace];
            let _: () = msg_send![
                &*workspace,
                openApplicationAtURL: &*url,
                configuration: &*settings,
                completionHandler: &*done
            ];
        }
        Some(())
    })?;
    receiver
        .recv_timeout(START_WAIT)
        .ok()
        .filter(|pid| *pid > 1)
}
