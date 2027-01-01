use std::ffi::CString;
use std::os::unix::ffi::OsStrExt;
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::path::PathBuf;
use std::time::Instant;

use block2::Block;
use objc2::ffi::{objc_setAssociatedObject, OBJC_ASSOCIATION_RETAIN_NONATOMIC};
use objc2::rc::{Allocated, Retained};
use objc2::runtime::{AnyObject, Bool, NSObject, Sel};
use objc2::{class, define_class, msg_send, AnyThread, DefinedClass};
use tauri::webview::PlatformWebview;
use tauri::{Runtime, WebviewBuilder};

use super::web_chooser::{answer_at, PanelAnswer, PanelAsk};
use super::web_site_data::text_of;

static DELEGATE_KEY: u8 = 0;

type OnFiles = Block<dyn Fn(*mut AnyObject)>;

pub(crate) struct GivenConfiguration(Retained<AnyObject>);

pub(crate) struct PopupAsk {
    pub(crate) address: String,
    pub(crate) configuration: GivenConfiguration,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct ViewHandle(usize);

pub(crate) struct PopupWatch {
    pub(crate) on_ask: Box<dyn Fn(PopupAsk) -> Option<ViewHandle> + Send>,
    pub(crate) on_close: Box<dyn Fn() + Send>,
}

struct Ivars {
    inner: Option<Retained<AnyObject>>,
    watch: PopupWatch,
}

define_class!(
    #[unsafe(super(NSObject))]
    #[name = "GoodboyPopupDelegate"]
    #[ivars = Ivars]
    struct PopupDelegate;

    impl PopupDelegate {
        #[unsafe(method(respondsToSelector:))]
        fn responds_to(&self, selector: Sel) -> Bool {
            let is_own: Bool = unsafe { msg_send![super(self), respondsToSelector: selector] };
            if is_own.as_bool() {
                return is_own;
            }
            match &self.ivars().inner {
                Some(inner) => unsafe { msg_send![&**inner, respondsToSelector: selector] },
                None => Bool::NO,
            }
        }

        #[unsafe(method(forwardingTargetForSelector:))]
        fn forwarding_target(&self, _selector: Sel) -> *mut AnyObject {
            self.ivars()
                .inner
                .as_ref()
                .map_or(std::ptr::null_mut(), |inner| {
                    Retained::as_ptr(inner).cast_mut()
                })
        }

        #[unsafe(method(webView:createWebViewWithConfiguration:forNavigationAction:windowFeatures:))]
        fn create_web_view(
            &self,
            _view: *mut AnyObject,
            configuration: *mut AnyObject,
            action: *mut AnyObject,
            _features: *mut AnyObject,
        ) -> *mut AnyObject {
            let answered = catch_unwind(AssertUnwindSafe(|| {
                let configuration = unsafe { Retained::retain(configuration) }?;
                (self.ivars().watch.on_ask)(PopupAsk {
                    address: address_of(action),
                    configuration: GivenConfiguration(configuration),
                })
            }));
            match answered {
                Ok(Some(ViewHandle(view))) => view as *mut AnyObject,
                Ok(None) => std::ptr::null_mut(),
                Err(_) => {
                    log::warn!("[browser] popup_ask_panicked");
                    std::ptr::null_mut()
                }
            }
        }

        #[unsafe(method(webView:runOpenPanelWithParameters:initiatedByFrame:completionHandler:))]
        fn run_open_panel(
            &self,
            view: *mut AnyObject,
            parameters: *mut AnyObject,
            frame: *mut AnyObject,
            on_files: &OnFiles,
        ) {
            let takes_several: Bool = unsafe { msg_send![parameters, allowsMultipleSelection] };
            let ask = PanelAsk {
                view: view as usize,
                site: site_of(frame),
                takes_several: takes_several.as_bool(),
                now: Instant::now(),
            };
            match answer_at(ask) {
                PanelAnswer::Files(paths) => {
                    let urls = file_urls_of(&paths);
                    on_files.call((Retained::as_ptr(&urls).cast_mut(),));
                }
                PanelAnswer::Nothing => on_files.call((std::ptr::null_mut(),)),
                PanelAnswer::AskThePerson => match &self.ivars().inner {
                    Some(inner) => unsafe {
                        msg_send![
                            &**inner,
                            webView: view,
                            runOpenPanelWithParameters: parameters,
                            initiatedByFrame: frame,
                            completionHandler: on_files
                        ]
                    },
                    None => on_files.call((std::ptr::null_mut(),)),
                },
            }
        }

        #[unsafe(method(webViewDidClose:))]
        fn did_close(&self, _view: *mut AnyObject) {
            if catch_unwind(AssertUnwindSafe(|| (self.ivars().watch.on_close)())).is_err() {
                log::warn!("[browser] popup_close_panicked");
            }
        }
    }
);

impl PopupDelegate {
    fn around(inner: Option<Retained<AnyObject>>, watch: PopupWatch) -> Retained<Self> {
        let made: Allocated<Self> = Self::alloc();
        let made = made.set_ivars(Ivars { inner, watch });
        unsafe { msg_send![super(made), init] }
    }
}

struct Origin {
    protocol: String,
    host: String,
    port: isize,
}

fn site_named(
    Origin {
        protocol,
        host,
        port,
    }: &Origin,
) -> String {
    let host = match host.contains(':') && !host.starts_with('[') {
        true => format!("[{host}]"),
        false => host.clone(),
    };
    let port = match port {
        0 => String::new(),
        port => format!(":{port}"),
    };
    tauri::Url::parse(&format!("{protocol}://{host}{port}"))
        .ok()
        .map(|url| url.origin())
        .filter(|origin| origin.is_tuple())
        .map(|origin| origin.ascii_serialization())
        .unwrap_or_default()
}

fn site_of(frame: *mut AnyObject) -> String {
    if frame.is_null() {
        return String::new();
    }
    let origin: *mut AnyObject = unsafe { msg_send![frame, securityOrigin] };
    if origin.is_null() {
        return String::new();
    }
    let (protocol, host) = unsafe { (msg_send![origin, protocol], msg_send![origin, host]) };
    site_named(&Origin {
        protocol: text_of(protocol).unwrap_or_default(),
        host: text_of(host).unwrap_or_default(),
        port: unsafe { msg_send![origin, port] },
    })
}

fn file_urls_of(paths: &[PathBuf]) -> Retained<AnyObject> {
    let urls: Retained<AnyObject> = unsafe { msg_send![class!(NSMutableArray), array] };
    for path in paths {
        let Ok(text) = CString::new(path.as_os_str().as_bytes()) else {
            continue;
        };
        unsafe {
            let text: Retained<AnyObject> =
                msg_send![class!(NSString), stringWithUTF8String: text.as_ptr()];
            let url: Retained<AnyObject> = msg_send![class!(NSURL), fileURLWithPath: &*text];
            let _: () = msg_send![&*urls, addObject: &*url];
        }
    }
    urls
}

fn address_of(action: *mut AnyObject) -> String {
    let request: Option<Retained<AnyObject>> = unsafe { msg_send![action, request] };
    let url: Option<Retained<AnyObject>> =
        request.and_then(|request| unsafe { msg_send![&*request, URL] });
    url.and_then(|url| text_of(unsafe { msg_send![&*url, absoluteString] }))
        .unwrap_or_default()
}

pub(crate) fn handle_of(platform: &PlatformWebview) -> ViewHandle {
    ViewHandle(platform.inner() as usize)
}

pub(crate) fn build_with_given<R: Runtime>(
    builder: WebviewBuilder<R>,
    GivenConfiguration(configuration): GivenConfiguration,
) -> WebviewBuilder<R> {
    let own_scripts: Retained<AnyObject> =
        unsafe { msg_send![class!(WKUserContentController), new] };
    let _: () = unsafe { msg_send![&*configuration, setUserContentController: &*own_scripts] };
    builder.with_webview_configuration(unsafe { Retained::cast_unchecked(configuration) })
}

pub(crate) fn watch_live_wk_web_view(platform: PlatformWebview, watch: PopupWatch) {
    let view = platform.inner().cast::<AnyObject>();
    let configuration: *mut AnyObject = unsafe { msg_send![view, configuration] };
    let preferences: *mut AnyObject = unsafe { msg_send![configuration, preferences] };
    let _: () =
        unsafe { msg_send![preferences, setJavaScriptCanOpenWindowsAutomatically: Bool::NO] };
    let inner: Option<Retained<AnyObject>> = unsafe { msg_send![view, UIDelegate] };
    let delegate = PopupDelegate::around(inner, watch);
    unsafe {
        objc_setAssociatedObject(
            view,
            (&raw const DELEGATE_KEY).cast(),
            Retained::as_ptr(&delegate).cast_mut().cast(),
            OBJC_ASSOCIATION_RETAIN_NONATOMIC,
        );
    }
    let _: () = unsafe { msg_send![view, setUIDelegate: &*delegate] };
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    use objc2::sel;

    use super::*;

    fn quiet_watch() -> PopupWatch {
        PopupWatch {
            on_ask: Box::new(|_| None),
            on_close: Box::new(|| ()),
        }
    }

    fn responds(delegate: &PopupDelegate, selector: Sel) -> bool {
        let answer: Bool = unsafe { msg_send![delegate, respondsToSelector: selector] };
        answer.as_bool()
    }

    #[test]
    fn answers_for_popups_and_leaves_the_rest_to_the_delegate_it_wraps() {
        let inner: Retained<AnyObject> =
            unsafe { msg_send![class!(NSMutableArray), arrayWithObject: class!(NSObject)] };
        let wrapped = PopupDelegate::around(Some(inner), quiet_watch());
        let alone = PopupDelegate::around(None, quiet_watch());

        for selector in [
            sel!(webView:createWebViewWithConfiguration:forNavigationAction:windowFeatures:),
            sel!(webViewDidClose:),
            sel!(webView:runOpenPanelWithParameters:initiatedByFrame:completionHandler:),
        ] {
            assert!(responds(&wrapped, selector));
            assert!(responds(&alone, selector));
        }
        assert!(responds(&wrapped, sel!(count)));
        assert!(!responds(&alone, sel!(count)));
        let count: usize = unsafe { msg_send![&*wrapped, count] };
        assert_eq!(count, 1);
    }

    #[test]
    fn names_the_site_of_a_frame_like_the_lent_one() {
        for (protocol, host, port, site) in [
            ("https", "acme.test", 0, "https://acme.test"),
            ("https", "acme.test", 443, "https://acme.test"),
            ("http", "localhost", 1420, "http://localhost:1420"),
            ("http", "::1", 80, "http://[::1]"),
            ("", "", 0, ""),
            ("file", "", 0, ""),
        ] {
            let origin = Origin {
                protocol: protocol.into(),
                host: host.into(),
                port,
            };
            assert_eq!(site_named(&origin), site);
        }
        assert_eq!(site_of(std::ptr::null_mut()), "");
    }

    #[test]
    fn a_panic_while_a_popup_closes_stops_before_the_engine() {
        let calls = Arc::new(AtomicUsize::new(0));
        let counted = Arc::clone(&calls);
        let delegate = PopupDelegate::around(
            None,
            PopupWatch {
                on_ask: Box::new(|_| None),
                on_close: Box::new(move || {
                    counted.fetch_add(1, Ordering::SeqCst);
                    panic!("a close went wrong");
                }),
            },
        );
        let _: () =
            unsafe { msg_send![&*delegate, webViewDidClose: std::ptr::null_mut::<AnyObject>()] };
        assert_eq!(calls.load(Ordering::SeqCst), 1);
    }
}
