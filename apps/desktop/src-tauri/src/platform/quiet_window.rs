use std::ffi::c_void;
use std::ptr::NonNull;

use objc2::runtime::{AnyClass, AnyObject};
use objc2::{msg_send, sel, MainThreadMarker};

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

fn is_main_thread() -> bool {
    MainThreadMarker::new().is_some()
}

fn window_on_main_thread(
    ns_window: tauri::Result<*mut c_void>,
    is_main_thread: bool,
) -> Option<NonNull<AnyObject>> {
    if !is_main_thread {
        return None;
    }
    NonNull::new(ns_window.ok()?.cast::<AnyObject>())
}

pub(crate) fn refuse_activation(window: &tauri::WebviewWindow) -> bool {
    let Some(ns_window) = window_on_main_thread(window.ns_window(), is_main_thread()) else {
        return false;
    };
    if !can_refuse_activation() {
        return false;
    }
    let _: () = unsafe { msg_send![ns_window.as_ref(), _setPreventsActivation: true] };
    true
}

pub(crate) fn join_full_screen(window: &tauri::WebviewWindow) {
    let Some(ns_window) = window_on_main_thread(window.ns_window(), is_main_thread()) else {
        return;
    };
    let behavior: usize = unsafe { msg_send![ns_window.as_ref(), collectionBehavior] };
    let _: () =
        unsafe { msg_send![ns_window.as_ref(), setCollectionBehavior: with_full_screen(behavior)] };
}

pub(crate) fn refresh_shadow(window: &tauri::Window) {
    let Some(ns_window) = window_on_main_thread(window.ns_window(), is_main_thread()) else {
        return;
    };
    let _: () = unsafe { msg_send![ns_window.as_ref(), invalidateShadow] };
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
        assert_eq!(window_on_main_thread(Ok(std::ptr::null_mut()), true), None);
    }

    #[test]
    fn a_window_is_left_alone_off_the_main_thread() {
        let window = NonNull::<AnyObject>::dangling();
        let pointer = window.as_ptr().cast::<c_void>();
        assert_eq!(window_on_main_thread(Ok(pointer), false), None);
        assert_eq!(window_on_main_thread(Ok(pointer), true), Some(window));
    }

    #[test]
    fn a_window_that_has_no_handle_is_left_alone() {
        let gone = Err(tauri::Error::WindowNotFound);
        assert_eq!(window_on_main_thread(gone, true), None);
    }

    #[test]
    fn joining_full_screen_keeps_the_other_behaviors() {
        assert_eq!(with_full_screen(1), 257);
        assert_eq!(with_full_screen(257), 257);
    }
}
