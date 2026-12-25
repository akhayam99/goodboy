use objc2::msg_send;
use objc2::rc::autoreleasepool;

use super::process_owner::{running_app, text_of, OwnerSource, SystemOwners};

pub(crate) fn app_name_of(pid: i32) -> Option<String> {
    let owner = SystemOwners.owner_pid(pid).unwrap_or(pid);
    autoreleasepool(|_| {
        let app = running_app(owner)?;
        text_of(unsafe { msg_send![&*app, localizedName] })
    })
    .filter(|name| !name.is_empty())
}

#[cfg(test)]
mod tests {
    use super::app_name_of;

    #[test]
    fn a_process_that_does_not_exist_has_no_name() {
        assert_eq!(app_name_of(i32::MAX), None);
    }
}
