use goodboy_mail_wire::caller::is_program_of;
use goodboy_mail_wire::rule::apples_mail_rule;
use objc2::rc::{autoreleasepool, Retained};
use objc2::runtime::AnyObject;
use objc2::{class, msg_send};

const MAIL: &std::ffi::CStr = c"com.apple.mail";

fn running_with_the_id_of_mail() -> Vec<i32> {
    autoreleasepool(|_| unsafe {
        let id: Option<Retained<AnyObject>> =
            msg_send![class!(NSString), stringWithUTF8String: MAIL.as_ptr()];
        let Some(id) = id else {
            return Vec::new();
        };
        let found: Retained<AnyObject> = msg_send![
            class!(NSRunningApplication),
            runningApplicationsWithBundleIdentifier: &*id
        ];
        let count: usize = msg_send![&*found, count];
        (0..count)
            .map(|place| {
                let app: Retained<AnyObject> = msg_send![&*found, objectAtIndex: place];
                msg_send![&*app, processIdentifier]
            })
            .collect()
    })
}

pub fn only_apples_mail_answers() -> bool {
    let rule = apples_mail_rule();
    running_with_the_id_of_mail()
        .into_iter()
        .all(|pid| is_program_of(pid, &rule))
}
