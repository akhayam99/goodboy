#![cfg_attr(not(target_os = "macos"), allow(dead_code))]

use std::cell::OnceCell;
use std::time::Duration;

use tauri::{Runtime, Webview};

use crate::util::MessageError;

pub(crate) const WORLD: &str = "goodboyAct";
pub(crate) const MAX_ANSWER_BYTES: usize = 512 * 1024;

const ACT_LIMIT: Duration = Duration::from_secs(3);

pub(crate) fn deadline_after(now_ms: i64) -> i64 {
    now_ms.saturating_add(i64::try_from(ACT_LIMIT.as_millis()).unwrap_or(i64::MAX))
}

pub(crate) struct ActCall<'a> {
    pub(crate) body: &'a str,
    pub(crate) arguments: &'a [(&'a str, &'a str)],
}

pub(crate) fn is_supported() -> bool {
    cfg!(target_os = "macos")
}

fn is_clean(value: &str) -> bool {
    !value.contains('\0')
}

fn arguments_are_clean(arguments: &[(&str, &str)]) -> bool {
    arguments
        .iter()
        .all(|(name, value)| is_clean(name) && is_clean(value))
}

fn bounded(answer: String) -> Option<String> {
    (answer.len() <= MAX_ANSWER_BYTES).then_some(answer)
}

fn kept_or_made<T: Clone>(kept: &OnceCell<T>, make: impl FnOnce() -> Option<T>) -> Option<T> {
    if let Some(value) = kept.get() {
        return Some(value.clone());
    }
    let made = make()?;
    Some(kept.get_or_init(|| made).clone())
}

#[cfg(target_os = "macos")]
mod apple {
    use std::cell::OnceCell;
    use std::ffi::CString;
    use std::panic::AssertUnwindSafe;
    use std::sync::mpsc::SyncSender;

    use block2::RcBlock;
    use objc2::rc::Retained;
    use objc2::runtime::{AnyObject, Bool};
    use objc2::{class, exception, msg_send};

    thread_local! {
        static KEPT_WORLD: OnceCell<Retained<AnyObject>> = const { OnceCell::new() };
    }

    fn kept_world() -> Option<Retained<AnyObject>> {
        KEPT_WORLD.with(|kept| {
            super::kept_or_made(kept, || {
                let name = text_of(super::WORLD)?;
                unsafe { msg_send![class!(WKContentWorld), worldWithName: name] }
            })
        })
    }

    fn text_of(value: &str) -> Option<*mut AnyObject> {
        let c_text = CString::new(value).ok()?;
        let object: *mut AnyObject =
            unsafe { msg_send![class!(NSString), stringWithUTF8String: c_text.as_ptr()] };
        (!object.is_null()).then_some(object)
    }

    fn rust_text_of(value: *mut AnyObject) -> Option<String> {
        use std::ffi::{c_char, CStr};
        if value.is_null() {
            return None;
        }
        let is_text: Bool = unsafe { msg_send![value, isKindOfClass: class!(NSString)] };
        if !is_text.as_bool() {
            return None;
        }
        let bytes: *const c_char = unsafe { msg_send![value, UTF8String] };
        if bytes.is_null() {
            return None;
        }
        unsafe { CStr::from_ptr(bytes) }
            .to_str()
            .ok()
            .map(str::to_owned)
    }

    fn dictionary_of(arguments: &[(&str, &str)]) -> Option<*mut AnyObject> {
        let dictionary: *mut AnyObject =
            unsafe { msg_send![class!(NSMutableDictionary), dictionary] };
        if dictionary.is_null() {
            return None;
        }
        for (name, value) in arguments {
            let (key, object) = (text_of(name)?, text_of(value)?);
            let _: () = unsafe { msg_send![dictionary, setObject: object, forKey: key] };
        }
        Some(dictionary)
    }

    pub(super) struct Run<'a> {
        pub(super) view: *mut AnyObject,
        pub(super) call: &'a super::ActCall<'a>,
        pub(super) sender: SyncSender<Option<String>>,
    }

    pub(super) fn run(Run { view, call, sender }: Run<'_>) {
        if view.is_null() {
            let _ = sender.try_send(None);
            return;
        }
        let started = exception::catch(AssertUnwindSafe(|| {
            let (Some(body), Some(arguments), Some(world)) = (
                text_of(call.body),
                dictionary_of(call.arguments),
                kept_world(),
            ) else {
                return false;
            };
            let done = sender.clone();
            let handler = RcBlock::new(move |result: *mut AnyObject, _error: *mut AnyObject| {
                let _ = done.try_send(rust_text_of(result));
            });
            let no_frame: *mut AnyObject = std::ptr::null_mut();
            let _: () = unsafe {
                msg_send![
                    view,
                    callAsyncJavaScript: body,
                    arguments: arguments,
                    inFrame: no_frame,
                    inContentWorld: &*world,
                    completionHandler: &*handler
                ]
            };
            true
        }));
        if !matches!(started, Ok(true)) {
            let _ = sender.try_send(None);
        }
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn run_act<R: Runtime>(
    webview: &Webview<R>,
    call: ActCall<'_>,
    unavailable: &str,
) -> Result<String, MessageError> {
    use std::sync::mpsc;

    let failed = || MessageError::Failed(unavailable.to_string());
    if !arguments_are_clean(call.arguments)
        || std::any::TypeId::of::<R>() != std::any::TypeId::of::<tauri::Wry>()
    {
        return Err(failed());
    }
    let (sender, receiver) = mpsc::sync_channel::<Option<String>>(1);
    let owned_body = call.body.to_string();
    let owned_arguments: Vec<(String, String)> = call
        .arguments
        .iter()
        .map(|(name, value)| ((*name).to_string(), (*value).to_string()))
        .collect();
    webview
        .with_webview(move |platform| {
            let view = platform.inner().cast::<objc2::runtime::AnyObject>();
            let pairs: Vec<(&str, &str)> = owned_arguments
                .iter()
                .map(|(name, value)| (name.as_str(), value.as_str()))
                .collect();
            let owned = ActCall {
                body: &owned_body,
                arguments: &pairs,
            };
            apple::run(apple::Run {
                view,
                call: &owned,
                sender,
            });
        })
        .map_err(|error| MessageError::Failed(error.to_string()))?;
    receiver
        .recv_timeout(ACT_LIMIT)
        .ok()
        .flatten()
        .and_then(bounded)
        .ok_or_else(failed)
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn run_act<R: Runtime>(
    _webview: &Webview<R>,
    _call: ActCall<'_>,
    unavailable: &str,
) -> Result<String, MessageError> {
    let _ = ACT_LIMIT;
    Err(MessageError::Failed(unavailable.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_a_value_that_holds_a_nul_byte() {
        assert!(arguments_are_clean(&[("text", "Northwind 42")]));
        assert!(!arguments_are_clean(&[("text", "a\0b")]));
        assert!(!arguments_are_clean(&[("a\0", "b")]));
    }

    #[test]
    fn keeps_an_answer_under_the_bound_and_drops_a_larger_one() {
        assert_eq!(bounded("ok".to_string()), Some("ok".to_string()));
        assert_eq!(bounded("a".repeat(MAX_ANSWER_BYTES + 1)), None);
    }

    #[test]
    fn gives_the_script_the_same_limit_the_caller_waits_for() {
        assert_eq!(deadline_after(1_000), 4_000);
        assert_eq!(deadline_after(i64::MAX), i64::MAX);
    }

    #[test]
    fn keeps_what_it_made_for_the_next_call_and_tries_again_after_a_miss() {
        use std::rc::Rc;

        let kept = OnceCell::new();
        assert!(kept_or_made::<Rc<str>>(&kept, || None).is_none());
        let first = kept_or_made(&kept, || Some(Rc::from("goodboyAct"))).expect("made");
        let alive = Rc::downgrade(&first);
        drop(first);

        let second = kept_or_made(&kept, || panic!("made twice")).expect("kept");

        assert!(Rc::ptr_eq(&alive.upgrade().expect("still alive"), &second));
    }

    #[test]
    fn the_world_is_made_in_one_place_and_kept() {
        let source = include_str!("web_act.rs");
        let shipped = source.split("mod tests").next().expect("the code");
        let made: Vec<&str> = shipped
            .lines()
            .filter(|line| line.contains("worldWithName"))
            .collect();

        assert_eq!(made.len(), 1);
        let before = shipped.split("worldWithName").next().expect("before it");
        assert!(before.ends_with("msg_send![class!(WKContentWorld), "));
        assert!(before.contains("super::kept_or_made(kept, || {"));
    }

    #[test]
    fn names_the_world_the_script_runs_in() {
        assert_eq!(WORLD, "goodboyAct");
        assert_eq!(is_supported(), cfg!(target_os = "macos"));
    }
}
