use super::capture::{CaptureFault, Channel, CHANNELS};
use super::state::{ChannelStatus, Failure, FailureKind, SettingsPane};

pub(crate) fn status_of(fault: &CaptureFault) -> ChannelStatus {
    match fault {
        CaptureFault::Denied => ChannelStatus::Denied,
        CaptureFault::NotAvailable | CaptureFault::DeviceLost(_) | CaptureFault::Failed(_) => {
            ChannelStatus::Unavailable
        }
    }
}

fn denied(channel: Channel) -> Failure {
    match channel {
        Channel::Mic => Failure {
            kind: FailureKind::PermissionDenied,
            message: "Microphone access is off for Goodboy. Allow it in System Settings, then try again."
                .to_string(),
            pane: Some(SettingsPane::Microphone),
        },
        Channel::System => Failure {
            kind: FailureKind::PermissionDenied,
            message: "Call audio is off for Goodboy. Allow System Audio Recording for Goodboy in System Settings, then start again."
                .to_string(),
            pane: Some(SettingsPane::ScreenRecording),
        },
    }
}

fn lost(channel: Channel) -> Failure {
    let message = match channel {
        Channel::Mic => "No microphone is available, so only the call is recorded.",
        Channel::System => "Call audio is not available, so only your microphone is recorded.",
    };
    Failure {
        kind: FailureKind::DeviceLost,
        message: message.to_string(),
        pane: None,
    }
}

pub(crate) fn notice_of(channel: Channel, fault: &CaptureFault) -> Failure {
    match fault {
        CaptureFault::Denied => denied(channel),
        CaptureFault::Failed(message) => Failure {
            kind: FailureKind::CaptureFailed,
            message: message.clone(),
            pane: None,
        },
        CaptureFault::NotAvailable | CaptureFault::DeviceLost(_) => lost(channel),
    }
}

pub(crate) fn not_available_here() -> Failure {
    Failure {
        kind: FailureKind::NotAvailableHere,
        message: "Meeting recording is not available on this system yet.".to_string(),
        pane: None,
    }
}

pub(crate) fn no_window() -> Failure {
    Failure {
        kind: FailureKind::NoWindow,
        message: "Recording stopped because no Goodboy window was open to show it.".to_string(),
        pane: None,
    }
}

pub(crate) fn failure_of(faults: &[(Channel, CaptureFault)]) -> Failure {
    for channel in CHANNELS {
        if let Some((_, CaptureFault::Denied)) = faults.iter().find(|(own, _)| *own == channel) {
            return denied(channel);
        }
    }
    if let Some((_, CaptureFault::Failed(message) | CaptureFault::DeviceLost(message))) = faults
        .iter()
        .find(|(_, fault)| matches!(fault, CaptureFault::Failed(_) | CaptureFault::DeviceLost(_)))
    {
        return Failure {
            kind: FailureKind::CaptureFailed,
            message: message.clone(),
            pane: None,
        };
    }
    not_available_here()
}

#[cfg(test)]
mod tests {
    use super::{failure_of, notice_of, status_of};
    use crate::meeting_recorder::capture::{CaptureFault, Channel};
    use crate::meeting_recorder::state::{ChannelStatus, FailureKind, SettingsPane};

    #[test]
    fn a_denied_microphone_points_at_the_microphone_pane() {
        let failure = failure_of(&[(Channel::Mic, CaptureFault::Denied)]);
        assert_eq!(failure.kind, FailureKind::PermissionDenied);
        assert_eq!(failure.pane, Some(SettingsPane::Microphone));
        assert!(failure.message.contains("System Settings"));
    }

    #[test]
    fn a_denied_call_channel_points_at_screen_recording() {
        let failure = failure_of(&[
            (Channel::Mic, CaptureFault::NotAvailable),
            (Channel::System, CaptureFault::Denied),
        ]);
        assert_eq!(failure.pane, Some(SettingsPane::ScreenRecording));
        assert!(failure.message.contains("System Audio Recording"));
    }

    #[test]
    fn two_denied_channels_name_the_microphone_first() {
        let failure = failure_of(&[
            (Channel::System, CaptureFault::Denied),
            (Channel::Mic, CaptureFault::Denied),
        ]);
        assert_eq!(failure.pane, Some(SettingsPane::Microphone));
    }

    #[test]
    fn a_capture_error_reports_its_own_message() {
        let failure = failure_of(&[(
            Channel::Mic,
            CaptureFault::Failed("engine broke".to_string()),
        )]);
        assert_eq!(failure.kind, FailureKind::CaptureFailed);
        assert_eq!(failure.message, "engine broke");
    }

    #[test]
    fn nothing_available_reads_as_not_available_here() {
        let failure = failure_of(&[
            (Channel::Mic, CaptureFault::NotAvailable),
            (Channel::System, CaptureFault::NotAvailable),
        ]);
        assert_eq!(failure.kind, FailureKind::NotAvailableHere);
    }

    #[test]
    fn a_lost_channel_notice_has_no_settings_pane() {
        let notice = notice_of(Channel::Mic, &CaptureFault::NotAvailable);
        assert_eq!(notice.kind, FailureKind::DeviceLost);
        assert_eq!(notice.pane, None);
        assert!(notice.message.contains("only the call"));
    }

    #[test]
    fn a_fault_maps_to_a_channel_status() {
        assert_eq!(status_of(&CaptureFault::Denied), ChannelStatus::Denied);
        assert_eq!(
            status_of(&CaptureFault::NotAvailable),
            ChannelStatus::Unavailable
        );
        assert_eq!(
            status_of(&CaptureFault::DeviceLost("gone".to_string())),
            ChannelStatus::Unavailable
        );
    }
}
