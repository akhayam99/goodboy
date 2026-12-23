use std::ffi::{c_void, CStr, CString};
use std::ptr::null_mut;
use std::sync::OnceLock;

use block2::{Block, RcBlock};
use objc2::rc::Retained;
use objc2::runtime::{AnyClass, AnyObject, AnyProtocol, Bool, ClassBuilder, Sel};
use objc2::{class, msg_send, sel};

use super::web_site_data::text_of;

const HANDLER_NAME: &CStr = c"goodboyPasskey";
const HANDLER_CLASS: &CStr = c"GoodboyPasskeyHandler";
const HANDLER_PROTOCOL: &CStr = c"WKScriptMessageHandlerWithReply";
const REFUSED: &CStr = c"refused";
const UTF8: usize = 4;
const MAX_BODY_BYTES: usize = 64 * 1024;

type ReplyFn = dyn Fn(*mut AnyObject, *mut AnyObject);

type ReceiveFn = unsafe extern "C-unwind" fn(
    *mut AnyObject,
    Sel,
    *mut AnyObject,
    *mut AnyObject,
    *mut Block<ReplyFn>,
);

extern "C" {
    static _dispatch_main_q: c_void;
    fn dispatch_async_f(
        queue: *const c_void,
        context: *mut c_void,
        work: extern "C" fn(*mut c_void),
    );
}

struct Sent {
    block: RcBlock<ReplyFn>,
    answer: Option<CString>,
}

extern "C" fn deliver(context: *mut c_void) {
    let sent = unsafe { Box::from_raw(context.cast::<Sent>()) };
    let Some(answer) = sent.answer.as_deref() else {
        let refused: *mut AnyObject =
            unsafe { msg_send![class!(NSString), stringWithUTF8String: REFUSED.as_ptr()] };
        sent.block.call((null_mut(), refused));
        return;
    };
    let text: *mut AnyObject =
        unsafe { msg_send![class!(NSString), stringWithUTF8String: answer.as_ptr()] };
    sent.block.call((text, null_mut()));
}

pub(crate) struct Reply {
    block: Option<RcBlock<ReplyFn>>,
}

unsafe impl Send for Reply {}

impl Reply {
    fn hand_over(&mut self, answer: Option<CString>) {
        let Some(block) = self.block.take() else {
            return;
        };
        let context = Box::into_raw(Box::new(Sent { block, answer }));
        unsafe { dispatch_async_f(&raw const _dispatch_main_q, context.cast(), deliver) };
    }

    pub(crate) fn send(mut self, answer: String) {
        self.hand_over(CString::new(answer).ok());
    }
}

impl Drop for Reply {
    fn drop(&mut self) {
        self.hand_over(None);
    }
}

pub(crate) struct ScriptMessage {
    pub(crate) handler: usize,
    pub(crate) body: String,
    pub(crate) is_main_frame: bool,
    pub(crate) scheme: String,
    pub(crate) host: String,
    pub(crate) port: u16,
    pub(crate) reply: Reply,
}

static ON_MESSAGE: OnceLock<fn(ScriptMessage)> = OnceLock::new();

fn body_of(message: *mut AnyObject) -> Option<String> {
    let body: *mut AnyObject = unsafe { msg_send![message, body] };
    if body.is_null() {
        return None;
    }
    let is_text: Bool = unsafe { msg_send![body, isKindOfClass: class!(NSString)] };
    if !is_text.as_bool() {
        return None;
    }
    let bytes: usize = unsafe { msg_send![body, lengthOfBytesUsingEncoding: UTF8] };
    if bytes > MAX_BODY_BYTES {
        return None;
    }
    text_of(body)
}

fn read(handler: usize, message: *mut AnyObject, reply: Reply) -> Option<ScriptMessage> {
    if message.is_null() {
        return None;
    }
    let body = body_of(message)?;
    let frame: *mut AnyObject = unsafe { msg_send![message, frameInfo] };
    if frame.is_null() {
        return None;
    }
    let is_main_frame: Bool = unsafe { msg_send![frame, isMainFrame] };
    let origin: *mut AnyObject = unsafe { msg_send![frame, securityOrigin] };
    if origin.is_null() {
        return None;
    }
    let scheme = text_of(unsafe { msg_send![origin, protocol] })?;
    let host = text_of(unsafe { msg_send![origin, host] })?;
    let port: isize = unsafe { msg_send![origin, port] };
    Some(ScriptMessage {
        handler,
        body,
        is_main_frame: is_main_frame.as_bool(),
        scheme,
        host,
        port: u16::try_from(port).unwrap_or(0),
        reply,
    })
}

unsafe extern "C-unwind" fn did_receive(
    this: *mut AnyObject,
    _cmd: Sel,
    _controller: *mut AnyObject,
    message: *mut AnyObject,
    reply: *mut Block<ReplyFn>,
) {
    if reply.is_null() {
        return;
    }
    let reply = Reply {
        block: Some(unsafe { &*reply }.copy()),
    };
    let Some(on_message) = ON_MESSAGE.get() else {
        return;
    };
    let handler = this as usize;
    without_unwinding(move || {
        if let Some(message) = read(handler, message, reply) {
            on_message(message);
        }
    });
}

fn without_unwinding(work: impl FnOnce()) -> bool {
    let ended = std::panic::catch_unwind(std::panic::AssertUnwindSafe(work));
    if ended.is_err() {
        log::warn!("[browser] passkey_message_panicked");
    }
    ended.is_ok()
}

fn handler_class() -> Option<&'static AnyClass> {
    static CLASS: OnceLock<Option<&'static AnyClass>> = OnceLock::new();
    *CLASS.get_or_init(|| {
        let Some(mut builder) = ClassBuilder::new(HANDLER_CLASS, class!(NSObject)) else {
            return AnyClass::get(HANDLER_CLASS);
        };
        if let Some(protocol) = AnyProtocol::get(HANDLER_PROTOCOL) {
            builder.add_protocol(protocol);
        }
        let receive: ReceiveFn = did_receive;
        unsafe {
            builder.add_method(
                sel!(userContentController:didReceiveScriptMessage:replyHandler:),
                receive,
            );
        }
        Some(builder.register())
    })
}

pub(crate) fn add_to_live_wk_web_view(
    platform: tauri::webview::PlatformWebview,
    on_message: fn(ScriptMessage),
) -> Option<usize> {
    let _ = ON_MESSAGE.set(on_message);
    let Some(handler_class) = handler_class() else {
        log::warn!("[browser] passkey_watch_skipped reason=no-handler-class");
        return None;
    };
    let Some(world_class) = AnyClass::get(c"WKContentWorld") else {
        log::warn!("[browser] passkey_watch_skipped reason=no-content-world");
        return None;
    };
    unsafe {
        let view = platform.inner().cast::<AnyObject>();
        let configuration: *mut AnyObject = msg_send![view, configuration];
        let controller: *mut AnyObject = msg_send![configuration, userContentController];
        if controller.is_null() {
            log::warn!("[browser] passkey_watch_skipped reason=no-content-controller");
            return None;
        }
        let world: *mut AnyObject = msg_send![world_class, pageWorld];
        if world.is_null() {
            log::warn!("[browser] passkey_watch_skipped reason=no-page-world");
            return None;
        }
        let name: *mut AnyObject = msg_send![
            class!(NSString),
            stringWithUTF8String: HANDLER_NAME.as_ptr()
        ];
        let handler: Retained<AnyObject> = msg_send![handler_class, new];
        let _: () =
            msg_send![controller, removeScriptMessageHandlerForName: name, contentWorld: world];
        let _: () = msg_send![
            controller,
            addScriptMessageHandlerWithReply: &*handler,
            contentWorld: world,
            name: name
        ];
        Some(Retained::as_ptr(&handler) as usize)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_panic_in_the_message_path_stops_before_the_engine() {
        assert!(without_unwinding(|| ()));
        assert!(!without_unwinding(|| panic!("a message went wrong")));
    }
}
