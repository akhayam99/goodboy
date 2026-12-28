use std::sync::Arc;

use tauri::{AppHandle, Manager};

use super::core::{Mic, MicWatch};
use crate::voice::{is_meeting_recording, Captures};

const IN_CALLS_KEY: &str = "voice.replyInCalls";

pub(super) struct SystemMicWatch(pub AppHandle);

fn is_switch_on(stored: Option<&str>) -> bool {
    stored == Some("true")
}

#[cfg(target_os = "macos")]
use crate::meeting_recorder::presence::families;
#[cfg(target_os = "macos")]
use crate::platform::audio_process::{
    AudioProcess, CoreAudioSource, ProcessSource, Reading, Running,
};

#[cfg(target_os = "macos")]
fn app_name_of(process: &AudioProcess) -> Option<String> {
    if process.is_ours {
        return None;
    }
    crate::platform::app_name::app_name_of(process.pid)
}

#[cfg(target_os = "macos")]
fn is_call_app(process: &AudioProcess) -> bool {
    process.is_ours
        || families::family_of_process(
            process.owner_bundle_id.as_deref(),
            process.bundle_id.as_deref(),
        )
        .is_some()
}

#[cfg(target_os = "macos")]
fn is_in_call(process: &AudioProcess) -> bool {
    process.input.is_yes() && (is_call_app(process) || process.output.is_yes())
}

#[cfg(target_os = "macos")]
fn may_be_in_call(process: &AudioProcess) -> bool {
    process.input == Running::Unknown && is_call_app(process)
}

#[cfg(target_os = "macos")]
fn mic_in(reading: &Reading, name_of: &dyn Fn(&AudioProcess) -> Option<String>) -> Mic {
    let Reading::Known(processes) = reading else {
        return Mic::Unclear;
    };
    if let Some(caller) = processes.iter().find(|process| is_in_call(process)) {
        return Mic::Taken {
            app: name_of(caller),
        };
    }
    if processes.iter().any(may_be_in_call) {
        return Mic::Unclear;
    }
    Mic::Free
}

#[cfg(target_os = "macos")]
fn mic_of_others() -> Mic {
    mic_in(
        &crate::meeting_recorder::presence::read_processes(),
        &app_name_of,
    )
}

#[cfg(not(target_os = "macos"))]
fn mic_of_others() -> Mic {
    Mic::Unclear
}

#[cfg(target_os = "macos")]
pub(super) fn can_tell() -> bool {
    CoreAudioSource.process_objects().is_some()
}

#[cfg(not(target_os = "macos"))]
pub(super) fn can_tell() -> bool {
    false
}

impl MicWatch for SystemMicWatch {
    fn read(&self) -> Mic {
        let is_held = self
            .0
            .try_state::<Arc<Captures>>()
            .is_some_and(|captures| captures.is_holding());
        if is_held {
            return Mic::Held;
        }
        if is_meeting_recording(&self.0) {
            return Mic::Recording;
        }
        mic_of_others()
    }

    fn is_allowed_in_calls(&self) -> bool {
        is_switch_on(crate::editor::read_text_setting(&self.0, IN_CALLS_KEY).as_deref())
    }

    fn is_listening(&self) -> bool {
        self.0
            .try_state::<Arc<Captures>>()
            .is_some_and(|captures| captures.has_listen())
    }
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::{is_switch_on, mic_in, Mic};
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

    fn read(processes: Vec<AudioProcess>) -> Mic {
        mic_in(&Reading::Known(processes), &|process| {
            process.bundle_id.clone()
        })
    }

    fn on_the_mic(bundle_id: Option<&str>, output: Running) -> AudioProcess {
        AudioProcess {
            output,
            ..process(bundle_id, Running::Yes)
        }
    }

    #[test]
    fn calls_stay_silent_until_the_switch_was_saved_on() {
        assert!(!is_switch_on(None));
        assert!(!is_switch_on(Some("false")));
        assert!(is_switch_on(Some("true")));
    }

    #[test]
    fn apps_that_only_play_sound_leave_the_mic_free() {
        let player = process(Some("com.acme.player"), Running::No);
        assert_eq!(read(vec![player]), Mic::Free);
        assert_eq!(read(Vec::new()), Mic::Free);
    }

    #[test]
    fn an_app_that_only_listens_is_no_call() {
        let assistant = on_the_mic(Some("com.apple.CoreSpeech"), Running::No);
        let recorder = on_the_mic(Some("com.acme.screenrecorder"), Running::No);
        let unnamed = on_the_mic(None, Running::No);
        assert_eq!(read(vec![assistant, recorder, unnamed]), Mic::Free);
    }

    #[test]
    fn an_app_that_listens_and_plays_is_a_call_named_when_it_has_a_name() {
        for app in [Some("com.acme.callapp"), None] {
            assert_eq!(
                read(vec![on_the_mic(app, Running::Yes)]),
                Mic::Taken {
                    app: app.map(str::to_string)
                }
            );
        }
    }

    #[test]
    fn a_known_call_app_or_a_browser_on_the_mic_is_a_call_even_when_nobody_speaks() {
        for app in ["us.zoom.xos", "com.google.Chrome.helper"] {
            assert_ne!(
                read(vec![on_the_mic(Some(app), Running::No)]),
                Mic::Free,
                "{app}"
            );
        }
        let owned = AudioProcess {
            owner_bundle_id: Some("com.apple.Safari".to_string()),
            ..on_the_mic(Some("com.apple.WebKit.GPU"), Running::No)
        };
        assert_ne!(read(vec![owned]), Mic::Free);
    }

    #[test]
    fn a_call_in_a_page_of_goodboy_is_a_call_too() {
        let page = AudioProcess {
            is_ours: true,
            ..on_the_mic(Some("com.apple.WebKit.GPU"), Running::No)
        };
        assert_eq!(super::app_name_of(&page), None);
        assert_ne!(read(vec![page]), Mic::Free);
    }

    #[test]
    fn only_an_app_that_makes_calls_can_leave_the_reading_unclear() {
        assert_eq!(mic_in(&Reading::Unknown, &|_| None), Mic::Unclear);
        let gone = process(None, Running::Unknown);
        assert_eq!(read(vec![gone.clone()]), Mic::Free);
        let unread = process(Some("us.zoom.xos"), Running::Unknown);
        assert_eq!(read(vec![gone, unread.clone()]), Mic::Unclear);
        let caller = on_the_mic(Some("com.hnc.Discord"), Running::Yes);
        assert_eq!(
            read(vec![unread, caller]),
            Mic::Taken {
                app: Some("com.hnc.Discord".to_string())
            }
        );
    }
}
