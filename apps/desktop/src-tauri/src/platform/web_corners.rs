#[cfg(any(target_os = "macos", test))]
pub(crate) const PANE_CORNER_RADIUS: f64 = 10.0;

#[cfg(target_os = "macos")]
const BOTTOM_CORNERS: usize = 0b0011;

#[cfg(target_os = "macos")]
pub(crate) fn round_live_wk_web_view(platform: tauri::webview::PlatformWebview) {
    use objc2::msg_send;
    use objc2::runtime::AnyObject;
    let view = platform.inner().cast::<AnyObject>();
    let _: () = unsafe { msg_send![view, setWantsLayer: true] };
    let layer: *mut AnyObject = unsafe { msg_send![view, layer] };
    if layer.is_null() {
        return;
    }
    let _: () = unsafe { msg_send![layer, setCornerRadius: PANE_CORNER_RADIUS] };
    let _: () = unsafe { msg_send![layer, setMaskedCorners: BOTTOM_CORNERS] };
    let _: () = unsafe { msg_send![layer, setMasksToBounds: true] };
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_the_frame_radius_token() {
        assert_eq!(PANE_CORNER_RADIUS, 10.0);
    }
}
