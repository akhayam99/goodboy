use std::ffi::CStr;

use objc2::runtime::AnyObject;
use objc2::{class, msg_send};

const SUBSTITUTIONS: [&CStr; 2] = [
    c"WebAutomaticDashSubstitutionEnabled",
    c"WebAutomaticQuoteSubstitutionEnabled",
];

pub(crate) fn keep_as_written() {
    for name in SUBSTITUTIONS {
        unsafe {
            let key: *mut AnyObject =
                msg_send![class!(NSString), stringWithUTF8String: name.as_ptr()];
            let no: *mut AnyObject = msg_send![class!(NSNumber), numberWithBool: false];
            let fallback: *mut AnyObject =
                msg_send![class!(NSDictionary), dictionaryWithObject: no, forKey: key];
            let defaults: *mut AnyObject = msg_send![class!(NSUserDefaults), standardUserDefaults];
            let _: () = msg_send![defaults, registerDefaults: fallback];
        }
    }
}
