use std::time::Duration;

use serde::Serialize;

use super::core::Mic;

pub(crate) const CALL_CHECK: Duration = Duration::from_secs(10);
pub(crate) const CALL_GONE: Duration = Duration::from_secs(60);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum NoteKind {
    Silent,
    Cut,
    Heard,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ReplyNote {
    pub kind: NoteKind,
    pub is_recording: bool,
    pub is_question: bool,
    pub app: Option<String>,
    pub is_on_speakers: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum Place {
    Recording,
    Call { app: Option<String> },
}

#[derive(Debug)]
struct Known {
    place: Place,
    is_here: bool,
    seen_at: Duration,
    asked_at: Duration,
    has_told_silent: bool,
    has_told_question: bool,
    told_speakers: Option<bool>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Silenced {
    pub was_heard: bool,
    pub is_question: bool,
}

impl Known {
    fn new(place: Place, now: Duration) -> Self {
        Known {
            place,
            is_here: true,
            seen_at: now,
            asked_at: now,
            has_told_silent: false,
            has_told_question: false,
            told_speakers: None,
        }
    }

    fn is_gone(&self, now: Duration) -> bool {
        now.saturating_sub(self.seen_at) >= CALL_GONE
    }

    fn mic(&self) -> Mic {
        match &self.place {
            Place::Recording => Mic::Free,
            Place::Call { app } => Mic::Taken { app: app.clone() },
        }
    }

    fn note(&self, kind: NoteKind) -> ReplyNote {
        let app = match &self.place {
            Place::Recording => None,
            Place::Call { app } => app.clone(),
        };
        ReplyNote {
            kind,
            is_recording: self.place == Place::Recording,
            is_question: false,
            app,
            is_on_speakers: false,
        }
    }
}

fn place_of(mic: &Mic) -> Option<Place> {
    match mic {
        Mic::Recording => Some(Place::Recording),
        Mic::Taken { app } => Some(Place::Call { app: app.clone() }),
        Mic::Free | Mic::Held | Mic::Unclear => None,
    }
}

#[derive(Debug, Default)]
pub(crate) struct Calls(Option<Known>);

impl Calls {
    pub(crate) fn notice(&mut self, mic: Mic, now: Duration) -> Mic {
        self.0.take_if(|known| known.is_gone(now));
        let place = place_of(&mic);
        if let Some(known) = self.0.as_mut() {
            known.asked_at = now;
            known.is_here = place.as_ref() == Some(&known.place);
            if known.is_here {
                known.seen_at = now;
                return mic;
            }
        }
        if let Some(place) = place {
            self.0 = Some(Known::new(place, now));
            return mic;
        }
        match (&mic, self.0.as_ref()) {
            (Mic::Free, Some(known)) => known.mic(),
            _ => mic,
        }
    }

    pub(crate) fn silent_note(&mut self, mic: &Mic, silenced: Silenced) -> Option<ReplyNote> {
        let place = place_of(mic)?;
        let known = self.0.as_mut().filter(|known| known.place == place)?;
        let is_question = silenced.is_question && place != Place::Recording;
        let told = match is_question {
            true => &mut known.has_told_question,
            false => &mut known.has_told_silent,
        };
        let is_told = std::mem::replace(told, true);
        let is_switched_off = !is_question && known.told_speakers.is_some();
        let is_quiet = match silenced.was_heard {
            true => is_switched_off,
            false => is_told,
        };
        if is_quiet {
            return None;
        }
        let kind = match silenced.was_heard {
            true => NoteKind::Cut,
            false => NoteKind::Silent,
        };
        Some(ReplyNote {
            is_question,
            ..known.note(kind)
        })
    }

    pub(crate) fn heard_note(&mut self, is_on_speakers: impl Fn() -> bool) -> Option<ReplyNote> {
        let known = self.0.as_mut().filter(|known| known.is_here)?;
        if known.place == Place::Recording {
            return None;
        }
        let is_on_speakers = is_on_speakers();
        if known.told_speakers == Some(is_on_speakers) {
            return None;
        }
        known.told_speakers = Some(is_on_speakers);
        Some(ReplyNote {
            is_on_speakers,
            ..known.note(NoteKind::Heard)
        })
    }

    pub(crate) fn wait(&self, now: Duration) -> Option<Duration> {
        let known = self.0.as_ref()?;
        Some((known.asked_at + CALL_CHECK).saturating_sub(now))
    }

    pub(crate) fn is_due(&self, now: Duration) -> bool {
        self.wait(now) == Some(Duration::ZERO)
    }
}
