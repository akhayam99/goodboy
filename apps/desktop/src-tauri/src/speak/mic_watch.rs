use std::sync::Arc;

use tauri::{AppHandle, Manager};

use super::core::{Mic, MicWatch};
use crate::voice::{is_meeting_recording, Captures};

pub(super) struct SystemMicWatch(pub AppHandle);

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
fn mic_in(reading: &Reading, name_of: &dyn Fn(&AudioProcess) -> Option<String>) -> Mic {
    let Reading::Known(processes) = reading else {
        log::info!("[speak] mic_unclear");
        return Mic::Unclear;
    };
    let holder = processes
        .iter()
        .find(|process| process.input.is_yes())
        .or_else(|| {
            processes
                .iter()
                .find(|process| process.input != Running::No)
        });
    let Some(holder) = holder else {
        return Mic::Free;
    };
    log::info!(
        "[speak] mic_taken app={} input={}",
        holder.bundle_id.as_deref().unwrap_or("unnamed"),
        holder.input.label()
    );
    if !holder.input.is_yes() {
        return Mic::Unclear;
    }
    Mic::Taken {
        app: name_of(holder),
    }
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
        if is_held || is_meeting_recording(&self.0) {
            return Mic::Taken { app: None };
        }
        mic_of_others()
    }
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::{mic_in, Mic};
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

    #[test]
    fn apps_that_only_play_sound_leave_the_mic_free() {
        let player = process(Some("com.acme.player"), Running::No);
        assert_eq!(read(vec![player]), Mic::Free);
        assert_eq!(read(Vec::new()), Mic::Free);
    }

    #[test]
    fn any_app_on_the_mic_takes_it_known_or_not_and_is_named_when_it_has_a_name() {
        for app in [Some("com.acme.callapp"), None] {
            let caller = process(app, Running::Yes);
            assert_eq!(
                read(vec![caller]),
                Mic::Taken {
                    app: app.map(str::to_string)
                }
            );
        }
    }

    #[test]
    fn a_call_in_a_page_of_goodboy_takes_it_too() {
        let page = AudioProcess {
            is_ours: true,
            ..process(Some("com.apple.WebKit.GPU"), Running::Yes)
        };
        assert_eq!(super::app_name_of(&page), None);
        assert_ne!(read(vec![page]), Mic::Free);
    }

    #[test]
    fn a_reading_that_cannot_tell_is_not_free_and_blames_no_app() {
        assert_eq!(mic_in(&Reading::Unknown, &|_| None), Mic::Unclear);
        let unclear = process(Some("com.acme.callapp"), Running::Unknown);
        assert_eq!(read(vec![unclear.clone()]), Mic::Unclear);
        let caller = process(Some("com.acme.dictate"), Running::Yes);
        assert_eq!(
            read(vec![unclear, caller]),
            Mic::Taken {
                app: Some("com.acme.dictate".to_string())
            }
        );
    }
}
