use std::sync::Arc;

use tauri::{AppHandle, Manager};

use super::core::MicWatch;
use crate::voice::{is_meeting_recording, Captures};

pub(super) struct SystemMicWatch(pub AppHandle);

#[cfg(target_os = "macos")]
fn is_free_in(reading: &crate::platform::audio_process::Reading) -> bool {
    use crate::platform::audio_process::{Reading, Running};
    let Reading::Known(processes) = reading else {
        return false;
    };
    let holder = processes
        .iter()
        .find(|process| process.input != Running::No);
    let Some(holder) = holder else {
        return true;
    };
    log::info!(
        "[speak] mic_taken app={} input={}",
        holder.bundle_id.as_deref().unwrap_or("unnamed"),
        holder.input.label()
    );
    false
}

#[cfg(target_os = "macos")]
fn is_free_of_calls() -> bool {
    is_free_in(&crate::meeting_recorder::presence::read_processes())
}

#[cfg(not(target_os = "macos"))]
fn is_free_of_calls() -> bool {
    false
}

impl MicWatch for SystemMicWatch {
    fn is_free(&self) -> bool {
        let is_held = self
            .0
            .try_state::<Arc<Captures>>()
            .is_some_and(|captures| captures.is_holding());
        !is_held && !is_meeting_recording(&self.0) && is_free_of_calls()
    }
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::is_free_in;
    use crate::platform::audio_process::{AudioProcess, Reading, Running};

    fn process(bundle_id: Option<&str>, input: Running) -> AudioProcess {
        AudioProcess {
            pid: 4242,
            bundle_id: bundle_id.map(str::to_string),
            owner_bundle_id: None,
            is_ours: false,
            input,
            output: Running::Yes,
        }
    }

    #[test]
    fn apps_that_only_play_sound_leave_the_mic_free() {
        let player = process(Some("com.acme.player"), Running::No);
        assert!(is_free_in(&Reading::Known(vec![player])));
        assert!(is_free_in(&Reading::Known(Vec::new())));
    }

    #[test]
    fn any_app_with_the_mic_open_takes_it_known_or_not() {
        for bundle_id in [Some("us.zoom.xos"), Some("com.acme.callapp"), None] {
            let caller = process(bundle_id, Running::Yes);
            assert!(!is_free_in(&Reading::Known(vec![caller])));
        }
    }

    #[test]
    fn a_call_in_a_page_of_this_app_takes_the_mic_too() {
        let page = AudioProcess {
            is_ours: true,
            ..process(None, Running::Yes)
        };
        assert!(!is_free_in(&Reading::Known(vec![page])));
    }

    #[test]
    fn a_reading_that_cannot_tell_counts_as_taken() {
        assert!(!is_free_in(&Reading::Unknown));
        let unclear = process(Some("com.acme.callapp"), Running::Unknown);
        assert!(!is_free_in(&Reading::Known(vec![unclear])));
    }
}
