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
    has_told_heard: bool,
}

impl Known {
    fn new(place: Place, now: Duration) -> Self {
        Known {
            place,
            is_here: true,
            seen_at: now,
            asked_at: now,
            has_told_silent: false,
            has_told_heard: false,
        }
    }

    fn is_gone(&self, now: Duration) -> bool {
        now.saturating_sub(self.seen_at) >= CALL_GONE
    }

    fn note(&self, kind: NoteKind, is_on_speakers: bool) -> ReplyNote {
        let app = match &self.place {
            Place::Recording => None,
            Place::Call { app } => app.clone(),
        };
        ReplyNote {
            kind,
            is_recording: self.place == Place::Recording,
            app,
            is_on_speakers,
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
    pub(crate) fn notice(&mut self, mic: &Mic, now: Duration) {
        self.0.take_if(|known| known.is_gone(now));
        let place = place_of(mic);
        if let Some(known) = self.0.as_mut() {
            known.asked_at = now;
            known.is_here = place.as_ref() == Some(&known.place);
            if known.is_here {
                known.seen_at = now;
                return;
            }
        }
        if let Some(place) = place {
            self.0 = Some(Known::new(place, now));
        }
    }

    pub(crate) fn silent_note(&mut self, was_heard: bool) -> Option<ReplyNote> {
        let known = self.0.as_mut().filter(|known| known.is_here)?;
        if known.has_told_silent && !was_heard {
            return None;
        }
        known.has_told_silent = true;
        let kind = match was_heard {
            true => NoteKind::Cut,
            false => NoteKind::Silent,
        };
        Some(known.note(kind, false))
    }

    pub(crate) fn heard_note(&mut self, is_on_speakers: impl Fn() -> bool) -> Option<ReplyNote> {
        let known = self.0.as_mut().filter(|known| known.is_here)?;
        if known.has_told_heard || known.place == Place::Recording {
            return None;
        }
        known.has_told_heard = true;
        Some(known.note(NoteKind::Heard, is_on_speakers()))
    }

    pub(crate) fn wait(&self, now: Duration) -> Option<Duration> {
        let known = self.0.as_ref()?;
        Some((known.asked_at + CALL_CHECK).saturating_sub(now))
    }

    pub(crate) fn is_due(&self, now: Duration) -> bool {
        self.wait(now) == Some(Duration::ZERO)
    }
}
