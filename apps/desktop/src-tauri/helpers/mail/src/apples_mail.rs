use goodboy_mail_wire::caller::is_program_of;
use goodboy_mail_wire::rule::apples_mail_rule;
use objc2::rc::{autoreleasepool, Retained};
use objc2::runtime::AnyObject;
use objc2::{class, msg_send};

const MAIL: &std::ffi::CStr = c"com.apple.mail";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Running {
    Nobody,
    ApplesMail,
    Stranger,
}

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

fn running_of(pids: &[i32], is_apples: impl Fn(i32) -> bool) -> Running {
    if pids.is_empty() {
        return Running::Nobody;
    }
    match pids.iter().all(|pid| is_apples(*pid)) {
        true => Running::ApplesMail,
        false => Running::Stranger,
    }
}

pub fn who_answers_as_mail() -> Running {
    let rule = apples_mail_rule();
    running_of(&running_with_the_id_of_mail(), |pid| {
        is_program_of(pid, &rule)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_closed_mail_is_not_a_checked_one() {
        assert_eq!(running_of(&[], |_| true), Running::Nobody);
        assert_eq!(running_of(&[7], |_| true), Running::ApplesMail);
        assert_eq!(running_of(&[7, 8], |pid| pid == 7), Running::Stranger);
    }
}
