#[cfg(any(target_os = "macos", test))]
pub(crate) const PAGE_CORNER_RADIUS: f64 = 6.0;

#[cfg(target_os = "macos")]
const ALL_CORNERS: usize = 0b1111;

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
    let _: () = unsafe { msg_send![layer, setCornerRadius: PAGE_CORNER_RADIUS] };
    let _: () = unsafe { msg_send![layer, setMaskedCorners: ALL_CORNERS] };
    let _: () = unsafe { msg_send![layer, setMasksToBounds: true] };
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_the_medium_radius_token() {
        assert_eq!(PAGE_CORNER_RADIUS, 6.0);
    }
}
