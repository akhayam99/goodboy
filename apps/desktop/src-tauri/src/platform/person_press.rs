use std::ptr::NonNull;
use std::time::Instant;

use block2::RcBlock;
use objc2::rc::Retained;
use objc2::runtime::{AnyClass, AnyObject, Bool};
use objc2::{class, msg_send};

use super::web_chooser::note_person_press;
use super::web_snapshot::Point;

const LEFT_MOUSE_DOWN: usize = 1;
const LEFT_MOUSE_DOWN_MASK: u64 = 1 << 1;
const KEY_DOWN_MASK: u64 = 1 << 10;

fn is_of(object: *mut AnyObject, class: &AnyClass) -> bool {
    let is_kind: Bool = unsafe { msg_send![object, isKindOfClass: class] };
    is_kind.as_bool()
}

fn pressed_view_of(event: *mut AnyObject) -> *mut AnyObject {
    let window: *mut AnyObject = unsafe { msg_send![event, window] };
    if window.is_null() {
        return window;
    }
    let kind: usize = unsafe { msg_send![event, type] };
    if kind != LEFT_MOUSE_DOWN {
        return unsafe { msg_send![window, firstResponder] };
    }
    let content: *mut AnyObject = unsafe { msg_send![window, contentView] };
    if content.is_null() {
        return content;
    }
    let point: Point = unsafe { msg_send![event, locationInWindow] };
    unsafe { msg_send![content, hitTest: point] }
}

fn web_view_around(view: *mut AnyObject) -> Option<usize> {
    let web_view = AnyClass::get(c"WKWebView")?;
    let mut view = view;
    while !view.is_null() && is_of(view, class!(NSView)) {
        if is_of(view, web_view) {
            return Some(view as usize);
        }
        view = unsafe { msg_send![view, superview] };
    }
    None
}

pub(crate) fn install() {
    let handler = RcBlock::new(|event: NonNull<AnyObject>| -> *mut AnyObject {
        let raw = event.as_ptr();
        if let Some(view) = web_view_around(pressed_view_of(raw)) {
            note_person_press(view, Instant::now());
        }
        raw
    });
    let monitor: Option<Retained<AnyObject>> = unsafe {
        msg_send![
            class!(NSEvent),
            addLocalMonitorForEventsMatchingMask: LEFT_MOUSE_DOWN_MASK | KEY_DOWN_MASK,
            handler: &*handler
        ]
    };
    std::mem::forget(monitor);
}
