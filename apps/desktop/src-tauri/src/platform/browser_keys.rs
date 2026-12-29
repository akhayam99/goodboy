use tauri::plugin::{Builder, TauriPlugin};
use tauri::webview::PlatformWebview;
use tauri::{Runtime, Webview};
use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Settings3;
use windows_core::Interface;

fn turn_off(platform: &PlatformWebview) -> windows_core::Result<()> {
    unsafe {
        platform
            .controller()
            .CoreWebView2()?
            .Settings()?
            .cast::<ICoreWebView2Settings3>()?
            .SetAreBrowserAcceleratorKeysEnabled(false)
    }
}

fn leave_keys_to<R: Runtime>(webview: &Webview<R>) {
    let asked = webview.with_webview(|platform| {
        if let Err(error) = turn_off(&platform) {
            log::warn!("[window] browser_keys_still_on reason={error}");
        }
    });
    if let Err(error) = asked {
        log::warn!("[window] browser_keys_still_on reason={error}");
    }
}

pub(crate) fn plugin<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("browser-keys")
        .on_webview_ready(|webview| {
            if !cfg!(debug_assertions) {
                leave_keys_to(&webview);
            }
        })
        .build()
}
