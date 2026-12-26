use super::bridge::MacAccess;

const REFUSED: i32 = -1743;
const UNASKED: i32 = -1744;

#[cfg(target_os = "macos")]
use crate::platform::mail_automation::mail_permission_status;

#[cfg(not(target_os = "macos"))]
fn mail_permission_status() -> Option<i32> {
    None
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
    access_of(mail_permission_status())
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
