use tauri::webview::{PermissionKind, PermissionResponse};

use super::guard;

pub(crate) fn answer_of(label: &str, kind: PermissionKind) -> PermissionResponse {
    let is_tab = guard::is_browser_label(label);
    match kind {
        PermissionKind::Microphone if is_tab => PermissionResponse::Default,
        PermissionKind::Camera if is_tab && !cfg!(target_os = "macos") => {
            PermissionResponse::Default
        }
        PermissionKind::Microphone | PermissionKind::Camera => PermissionResponse::Deny,
        _ => PermissionResponse::Default,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_page_never_opens_the_microphone_without_a_question() {
        assert_eq!(
            answer_of("browse-1", PermissionKind::Microphone),
            PermissionResponse::Default
        );
    }

    #[test]
    fn a_page_shown_by_the_app_never_gets_the_microphone_or_camera() {
        for label in ["main", "win-2"] {
            for kind in [PermissionKind::Microphone, PermissionKind::Camera] {
                assert_eq!(answer_of(label, kind), PermissionResponse::Deny);
            }
        }
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn a_page_never_gets_the_camera_goodboy_has_no_permission_for() {
        assert_eq!(
            answer_of("browse-1", PermissionKind::Camera),
            PermissionResponse::Deny
        );
    }

    #[test]
    fn no_capture_is_ever_allowed_without_a_question() {
        for label in ["main", "browse-1"] {
            for kind in [
                PermissionKind::Microphone,
                PermissionKind::Camera,
                PermissionKind::DisplayCapture,
                PermissionKind::Other,
            ] {
                assert_ne!(answer_of(label, kind), PermissionResponse::Allow);
            }
        }
    }

    #[test]
    fn the_app_answers_every_capture_request() {
        let source = include_str!("../lib.rs");
        assert!(source.contains(
            ".on_permission_request(|webview, kind| browser::capture_answer_of(webview.label(), kind))"
        ));
    }
}
