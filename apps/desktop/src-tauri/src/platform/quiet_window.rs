use std::ffi::c_void;

use objc2::runtime::{AnyClass, AnyObject};
use objc2::{msg_send, sel};

const FULL_SCREEN_AUXILIARY: usize = 1 << 8;

pub(crate) fn can_refuse_activation() -> bool {
    AnyClass::get(c"NSWindow").is_some_and(|class| {
        class
            .instance_method(sel!(_setPreventsActivation:))
            .is_some()
    })
}

pub(crate) fn with_full_screen(behavior: usize) -> usize {
    behavior | FULL_SCREEN_AUXILIARY
}

pub(crate) unsafe fn refuse_activation(ns_window: *mut c_void) -> bool {
    let Some(window) = ns_window.cast::<AnyObject>().as_ref() else {
        return false;
    };
    if !can_refuse_activation() {
        return false;
    }
    let _: () = msg_send![window, _setPreventsActivation: true];
    true
}

pub(crate) unsafe fn join_full_screen(ns_window: *mut c_void) {
    let Some(window) = ns_window.cast::<AnyObject>().as_ref() else {
        return;
    };
    let behavior: usize = msg_send![window, collectionBehavior];
    let _: () = msg_send![window, setCollectionBehavior: with_full_screen(behavior)];
}

pub(crate) unsafe fn refresh_shadow(ns_window: *mut c_void) {
    let Some(window) = ns_window.cast::<AnyObject>().as_ref() else {
        return;
    };
    let _: () = msg_send![window, invalidateShadow];
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn this_mac_can_keep_a_window_from_activating_the_app() {
        assert!(can_refuse_activation());
    }

    #[test]
    fn the_refusal_takes_one_boolean() {
        let method = AnyClass::get(c"NSWindow")
            .and_then(|class| class.instance_method(sel!(_setPreventsActivation:)))
            .expect("the selector");
        assert_eq!(method.arguments_count(), 3);
        let kind = method.argument_type(2).expect("an argument type");
        let kind = kind.to_string_lossy();
        assert!(matches!(&*kind, "B" | "c"), "{kind}");
    }

    #[test]
    fn a_null_window_is_left_alone() {
        assert!(!unsafe { refuse_activation(std::ptr::null_mut()) });
        unsafe { join_full_screen(std::ptr::null_mut()) };
        unsafe { refresh_shadow(std::ptr::null_mut()) };
    }

    #[test]
    fn joining_full_screen_keeps_the_other_behaviors() {
        assert_eq!(with_full_screen(1), 257);
        assert_eq!(with_full_screen(257), 257);
    }
}
