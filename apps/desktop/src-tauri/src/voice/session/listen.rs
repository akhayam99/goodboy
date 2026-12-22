use std::collections::VecDeque;
use std::sync::{Arc, Mutex};

use super::{error_of, lock, Captures, Meter};
use crate::meeting_recorder::capture::{Capture, CaptureEvent, CaptureFault, CaptureSink, Channel};
use crate::transcribe::link::CommandRequest;
use crate::voice::endpoint::{Endpointer, Phrase};
use crate::voice::error::VoiceError;
use crate::voice::types::{
    is_spoken_language, is_voice_language, level_of, vocabulary_of, ListenState,
    ListenStatePayload, ListenStop, PhraseInfo, Readiness, StartedListening, TranscriptPayload,
    Unheard, LEVEL_EVERY_MS, LISTEN_QUIET_MS, MIN_SPEECH_SAMPLES,
};

pub(super) struct Heard {
    endpoint: Endpointer,
    ready: VecDeque<Phrase>,
    fault: Option<CaptureFault>,
    activity_at_ms: i64,
    level_at_ms: i64,
    peak: f32,
}

pub(super) struct Listen {
    id: String,
    window_label: String,
    language: String,
    vocabulary: Vec<String>,
    offered: Vec<String>,
    settled: Option<String>,
    heard: Arc<Mutex<Heard>>,
    capture: Option<Box<dyn Capture>>,
    is_paused: bool,
    is_paused_for_hold: bool,
    has_loop: bool,
}

pub(crate) struct ListenParams<'a> {
    pub window_label: &'a str,
    pub language: &'a str,
    pub vocabulary: Vec<String>,
    pub offered: Vec<String>,
    pub settled: Option<String>,
}

fn sink_of(heard: Arc<Mutex<Heard>>, meter: Meter) -> CaptureSink {
    Arc::new(move |event| match event {
        CaptureEvent::Samples(Channel::Mic, samples) => {
            let now = (meter.now_ms)();
            let level = level_of(&samples);
            let due_peak = {
                let mut guard = lock(&heard);
                let phrases = guard.endpoint.push(&samples);
                let has_phrases = !phrases.is_empty();
                guard.ready.extend(phrases);
                if has_phrases || guard.endpoint.is_in_phrase() {
                    guard.activity_at_ms = now;
                }
                guard.peak = guard.peak.max(level);
                let is_due = now - guard.level_at_ms >= LEVEL_EVERY_MS;
                is_due.then(|| {
                    guard.level_at_ms = now;
                    std::mem::take(&mut guard.peak)
                })
            };
            if let Some(peak) = due_peak {
                meter.events.level(&meter.window_label, peak);
            }
        }
        CaptureEvent::Fault(_, fault) => {
            lock(&heard).fault = Some(fault);
        }
        _ => {}
    })
}

fn stop_of(fault: &CaptureFault) -> ListenStop {
    match fault {
        CaptureFault::Denied => ListenStop::Blocked,
        _ => ListenStop::DeviceLost,
    }
}

impl Captures {
    fn listen_event(
        &self,
        window_label: &str,
        id: &str,
        state: ListenState,
        reason: Option<ListenStop>,
    ) {
        self.events.listen_state(
            window_label,
            &ListenStatePayload {
                listen_id: id.to_string(),
                state,
                reason,
            },
        );
    }

    fn open_listen(
        &self,
        heard: &Arc<Mutex<Heard>>,
        window_label: &str,
    ) -> Result<Box<dyn Capture>, CaptureFault> {
        lock(heard).endpoint = Endpointer::new((self.now_ms)());
        let meter = Meter {
            events: Arc::clone(&self.events),
            window_label: window_label.to_string(),
            now_ms: self.now_ms,
        };
        self.backend
            .start(Channel::Mic, sink_of(Arc::clone(heard), meter))
    }

    pub(crate) fn listen_start(
        &self,
        params: ListenParams<'_>,
    ) -> Result<StartedListening, VoiceError> {
        let ListenParams {
            window_label,
            language,
            vocabulary,
            offered,
            settled,
        } = params;
        if !is_voice_language(language) {
            return Err(VoiceError::InvalidLanguage);
        }
        if (self.is_meeting_recording)() {
            return Err(VoiceError::MeetingRecording);
        }
        let moved = {
            let mut inner = lock(&self.inner);
            if let Some(slot) = inner.slot.as_ref() {
                if slot.window_label == window_label {
                    return Err(VoiceError::Holding);
                }
                return Err(VoiceError::BusyInOtherWindow);
            }
            if let Some(listen) = inner.listen.as_ref() {
                if listen.window_label == window_label {
                    return Ok(StartedListening {
                        listen_id: listen.id.clone(),
                        is_new: false,
                    });
                }
            }
            match self.speech.readiness() {
                Readiness::Ready => {}
                Readiness::Downloading => {
                    drop(inner);
                    self.events
                        .mic_state(window_label, crate::voice::types::MicState::Downloading);
                    return Err(VoiceError::ModelDownloading);
                }
                Readiness::Unavailable(message) => return Err(VoiceError::Unavailable(message)),
            }
            inner.listen.take()
        };
        if let Some(mut old) = moved {
            if let Some(capture) = old.capture.take() {
                capture.stop();
            }
            self.listen_event(
                &old.window_label,
                &old.id,
                ListenState::Stopped,
                Some(ListenStop::Moved),
            );
        }
        let heard = Arc::new(Mutex::new(Heard {
            endpoint: Endpointer::new((self.now_ms)()),
            ready: VecDeque::new(),
            fault: None,
            activity_at_ms: (self.now_ms)(),
            level_at_ms: 0,
            peak: 0.0,
        }));
        let id = {
            let mut inner = lock(&self.inner);
            if inner.slot.is_some() || inner.listen.is_some() {
                return Err(VoiceError::BusyInOtherWindow);
            }
            inner.next += 1;
            let id = format!("voice-listen-{}", inner.next);
            inner.listen = Some(Listen {
                id: id.clone(),
                window_label: window_label.to_string(),
                language: language.to_string(),
                vocabulary: vocabulary_of(vocabulary),
                offered: offered
                    .into_iter()
                    .filter(|value| is_spoken_language(value))
                    .collect(),
                settled: settled.filter(|value| is_spoken_language(value)),
                heard: Arc::clone(&heard),
                capture: None,
                is_paused: false,
                is_paused_for_hold: false,
                has_loop: false,
            });
            id
        };
        let opened = self.open_listen(&heard, window_label);
        let capture = match opened {
            Ok(capture) => capture,
            Err(fault) => {
                let reason = stop_of(&fault);
                self.listen_drop(&id);
                self.listen_event(window_label, &id, ListenState::Stopped, Some(reason));
                return Err(error_of(fault));
            }
        };
        let mut inner = lock(&self.inner);
        let Some(listen) = inner.listen.as_mut().filter(|listen| listen.id == id) else {
            drop(inner);
            capture.stop();
            return Err(VoiceError::Cancelled);
        };
        listen.capture = Some(capture);
        drop(inner);
        self.listen_event(window_label, &id, ListenState::Listening, None);
        Ok(StartedListening {
            listen_id: id,
            is_new: true,
        })
    }

    fn listen_drop(&self, id: &str) {
        let mut inner = lock(&self.inner);
        if inner.listen.as_ref().is_some_and(|listen| listen.id == id) {
            inner.listen = None;
        }
    }

    fn listen_owned(&self, id: &str, window_label: &str) -> Result<(), VoiceError> {
        let inner = lock(&self.inner);
        let Some(listen) = inner.listen.as_ref().filter(|listen| listen.id == id) else {
            return Err(VoiceError::UnknownCapture);
        };
        if listen.window_label != window_label {
            return Err(VoiceError::WrongWindow);
        }
        Ok(())
    }

    pub(crate) fn claim_listen_loop(&self, id: &str) -> bool {
        let mut inner = lock(&self.inner);
        let Some(listen) = inner.listen.as_mut().filter(|listen| listen.id == id) else {
            return false;
        };
        if listen.has_loop {
            return false;
        }
        listen.has_loop = true;
        true
    }

    fn listen_close(&self, id: &str, reason: ListenStop) {
        let taken = {
            let mut inner = lock(&self.inner);
            if !inner.listen.as_ref().is_some_and(|listen| listen.id == id) {
                return;
            }
            inner.listen.take()
        };
        let Some(mut listen) = taken else {
            return;
        };
        if let Some(capture) = listen.capture.take() {
            capture.stop();
        }
        let mut heard = lock(&listen.heard);
        heard.ready.clear();
        drop(heard);
        self.listen_event(
            &listen.window_label,
            &listen.id,
            ListenState::Stopped,
            Some(reason),
        );
    }

    pub(crate) fn listen_stop(&self, id: &str, window_label: &str) -> Result<(), VoiceError> {
        self.listen_owned(id, window_label)?;
        self.listen_close(id, ListenStop::Stopped);
        Ok(())
    }

    pub(crate) fn listen_pause(&self, id: &str, window_label: &str) -> Result<(), VoiceError> {
        self.listen_owned(id, window_label)?;
        self.pause_listen(id, false);
        Ok(())
    }

    fn pause_listen(&self, id: &str, is_for_hold: bool) {
        let (capture, window_label) = {
            let mut inner = lock(&self.inner);
            let Some(listen) = inner.listen.as_mut().filter(|listen| listen.id == id) else {
                return;
            };
            if listen.is_paused {
                return;
            }
            listen.is_paused = true;
            listen.is_paused_for_hold = is_for_hold;
            (listen.capture.take(), listen.window_label.clone())
        };
        if let Some(capture) = capture {
            capture.stop();
        }
        let flushed = {
            let inner = lock(&self.inner);
            inner
                .listen
                .as_ref()
                .filter(|listen| listen.id == id)
                .map(|listen| Arc::clone(&listen.heard))
        };
        if let Some(heard) = flushed {
            let mut guard = lock(&heard);
            if let Some(phrase) = guard.endpoint.flush() {
                guard.ready.push_back(phrase);
            }
        }
        self.listen_event(&window_label, id, ListenState::Paused, None);
    }

    pub(crate) fn listen_resume(&self, id: &str, window_label: &str) -> Result<(), VoiceError> {
        self.listen_owned(id, window_label)?;
        self.resume_listen(id)
    }

    fn resume_listen(&self, id: &str) -> Result<(), VoiceError> {
        let (heard, window_label) = {
            let mut inner = lock(&self.inner);
            if inner.slot.is_some() {
                return Err(VoiceError::Holding);
            }
            let Some(listen) = inner.listen.as_mut().filter(|listen| listen.id == id) else {
                return Err(VoiceError::UnknownCapture);
            };
            if !listen.is_paused {
                return Ok(());
            }
            listen.is_paused = false;
            listen.is_paused_for_hold = false;
            (Arc::clone(&listen.heard), listen.window_label.clone())
        };
        let capture = match self.open_listen(&heard, &window_label) {
            Ok(capture) => capture,
            Err(fault) => {
                self.listen_close(id, stop_of(&fault));
                return Err(error_of(fault));
            }
        };
        let mut inner = lock(&self.inner);
        let Some(listen) = inner.listen.as_mut().filter(|listen| listen.id == id) else {
            drop(inner);
            capture.stop();
            return Err(VoiceError::Cancelled);
        };
        listen.capture = Some(capture);
        drop(inner);
        self.listen_event(&window_label, id, ListenState::Listening, None);
        Ok(())
    }

    pub(super) fn listen_yield_to_hold(&self, window_label: &str) -> Result<(), VoiceError> {
        let id = {
            let inner = lock(&self.inner);
            let Some(listen) = inner.listen.as_ref() else {
                return Ok(());
            };
            if listen.window_label != window_label {
                return Err(VoiceError::BusyInOtherWindow);
            }
            listen.id.clone()
        };
        self.pause_listen(&id, true);
        Ok(())
    }

    pub(super) fn listen_after_hold(&self) {
        let id = {
            let inner = lock(&self.inner);
            inner
                .listen
                .as_ref()
                .filter(|listen| listen.is_paused_for_hold)
                .map(|listen| listen.id.clone())
        };
        if let Some(id) = id {
            let _ = self.resume_listen(&id);
        }
    }

    pub(super) fn listen_cancel_window(&self, window_label: &str) {
        let id = lock(&self.inner)
            .listen
            .as_ref()
            .filter(|listen| listen.window_label == window_label)
            .map(|listen| listen.id.clone());
        if let Some(id) = id {
            self.listen_close(&id, ListenStop::Stopped);
        }
    }

    fn is_listening(&self, id: &str) -> bool {
        lock(&self.inner)
            .listen
            .as_ref()
            .is_some_and(|listen| listen.id == id)
    }

    pub(crate) fn listen_step(&self, id: &str) -> bool {
        let (heard, window_label) = {
            let inner = lock(&self.inner);
            let Some(listen) = inner.listen.as_ref().filter(|listen| listen.id == id) else {
                return false;
            };
            (Arc::clone(&listen.heard), listen.window_label.clone())
        };
        let fault = lock(&heard).fault.take();
        if let Some(fault) = fault {
            self.listen_close(id, stop_of(&fault));
            return false;
        }
        loop {
            let next = lock(&heard).ready.pop_front();
            let Some(phrase) = next else {
                break;
            };
            self.hear_phrase(id, &window_label, phrase);
            if !self.is_listening(id) {
                return false;
            }
        }
        let is_quiet = {
            let guard = lock(&heard);
            !guard.endpoint.is_in_phrase()
                && guard.ready.is_empty()
                && (self.now_ms)() - guard.activity_at_ms >= LISTEN_QUIET_MS
        };
        if is_quiet {
            self.listen_close(id, ListenStop::Quiet);
            return false;
        }
        true
    }

    fn hear_phrase(&self, id: &str, window_label: &str, phrase: Phrase) {
        if phrase.samples.len() < MIN_SPEECH_SAMPLES {
            return;
        }
        let (request, language, number) = {
            let mut inner = lock(&self.inner);
            let Some(listen) = inner.listen.as_ref().filter(|listen| listen.id == id) else {
                return;
            };
            let request = CommandRequest {
                samples: phrase.samples,
                language: listen.language.clone(),
                vocabulary: listen.vocabulary.clone(),
                offered: listen.offered.clone(),
                settled: listen.settled.clone(),
                is_partial: false,
            };
            let language = listen.language.clone();
            inner.next_phrase += 1;
            (request, language, inner.next_phrase)
        };
        let outcome = self.speech.transcribe(request);
        if !self.is_listening(id) {
            return;
        }
        let info = PhraseInfo {
            id: format!("voice-phrase-{number}"),
            started_at_ms: phrase.started_at_ms,
            ended_at_ms: phrase.ended_at_ms,
        };
        let payload = match outcome {
            Ok(spoken) if spoken.text.is_empty() => return,
            Ok(spoken) => TranscriptPayload {
                capture_id: id.to_string(),
                committed: spoken.text,
                pending_words: 0,
                language: spoken.language.unwrap_or(language),
                settled: spoken.settled,
                is_final: true,
                phrase: Some(info),
                error: None,
            },
            Err(Unheard::Superseded) => return,
            Err(Unheard::Failed(message)) => TranscriptPayload {
                capture_id: id.to_string(),
                committed: String::new(),
                pending_words: 0,
                language,
                settled: None,
                is_final: true,
                phrase: Some(info),
                error: Some(message),
            },
        };
        self.events.transcript(window_label, &payload);
    }
}
