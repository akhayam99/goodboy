use std::collections::VecDeque;
use std::sync::{Arc, Mutex};

use super::{error_of, lock, Captures, Meter};
use crate::meeting_recorder::capture::{Capture, CaptureEvent, CaptureFault, CaptureSink, Channel};
use crate::transcribe::link::{CommandRequest, LanguageWords};
use crate::voice::commit::Commits;
use crate::voice::endpoint::{Endpointer, Phrase};
use crate::voice::error::VoiceError;
use crate::voice::types::{
    is_spoken_language, is_voice_language, level_of, vocabulary_of, words_of, ListenState,
    ListenStatePayload, ListenStop, PhraseInfo, Readiness, StartedListening, TranscriptPayload,
    Unheard, LEVEL_EVERY_MS, LISTEN_HOLD_SETTLE_MS, LISTEN_QUIET_MS, LISTEN_WAIT_CAP_MS,
    LISTEN_WORDLESS_MS, MIN_SPEECH_SAMPLES, PARTIAL_EVERY_MS,
};

struct Live {
    seq: u64,
    started_at_ms: i64,
    partial_samples: usize,
    is_shown: bool,
    commits: Commits,
}

pub(super) struct Heard {
    endpoint: Endpointer,
    ready: VecDeque<Phrase>,
    held: Option<Phrase>,
    fault: Option<CaptureFault>,
    live: Option<Live>,
    words_at_ms: i64,
    is_waiting: bool,
    wait_since_ms: Option<i64>,
    partial_at_ms: i64,
    level_at_ms: i64,
    peak: f32,
}

impl Heard {
    fn is_saying(&self, now: i64) -> bool {
        let Some(started_at) = self.endpoint.phrase_started_at_ms() else {
            return false;
        };
        let has_words = self
            .live
            .as_ref()
            .is_some_and(|live| live.is_shown && self.endpoint.seq_in_phrase() == Some(live.seq));
        has_words || now - started_at < LISTEN_WORDLESS_MS
    }

    fn is_held_open(&self, now: i64) -> bool {
        self.is_waiting
            && self
                .wait_since_ms
                .is_some_and(|since| now - since < LISTEN_WAIT_CAP_MS)
    }

    fn release_held(&mut self) {
        if let Some(phrase) = self.held.take() {
            self.ready.push_back(phrase);
        }
    }
}

struct HoldStart {
    mark_ms: Option<i64>,
}

pub(super) struct Listen {
    id: String,
    window_label: String,
    language: String,
    vocabulary: Vec<String>,
    words: LanguageWords,
    offered: Vec<String>,
    settled: Option<String>,
    heard: Arc<Mutex<Heard>>,
    capture: Option<Box<dyn Capture>>,
    is_paused: bool,
    is_paused_for_hold: bool,
    has_loop: bool,
}

impl Listen {
    pub(super) fn heard_until_ms(&self) -> i64 {
        lock(&self.heard).endpoint.heard_until_ms()
    }
}

pub(crate) struct ListenParams<'a> {
    pub window_label: &'a str,
    pub language: &'a str,
    pub vocabulary: Vec<String>,
    pub words: LanguageWords,
    pub offered: Vec<String>,
    pub settled: Option<String>,
}

fn sink_of(heard: Arc<Mutex<Heard>>, meter: Meter) -> CaptureSink {
    Arc::new(move |event| match event {
        CaptureEvent::Samples(Channel::Mic, samples) => {
            let now = (meter.now_ms)();
            let closed = meter.gate.closed_samples(samples.len());
            let samples = samples.get(closed..).unwrap_or(&[]);
            let level = level_of(samples);
            let due_peak = {
                let mut guard = lock(&heard);
                if closed > 0 {
                    let phrases = guard.endpoint.push_muted(closed);
                    guard.ready.extend(phrases);
                }
                let phrases = guard.endpoint.push(samples);
                guard.ready.extend(phrases);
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
        let mut guard = lock(heard);
        let first_seq = guard.endpoint.next_seq();
        guard.endpoint = Endpointer::new((self.now_ms)(), first_seq);
        drop(guard);
        let meter = self.meter_of(window_label);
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
            words,
            offered,
            settled,
        } = params;
        if !is_voice_language(language) {
            return Err(VoiceError::InvalidLanguage);
        }
        if (self.is_meeting_recording)() {
            return Err(VoiceError::MeetingRecording);
        }
        self.hush_reply();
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
            endpoint: Endpointer::new((self.now_ms)(), 1),
            ready: VecDeque::new(),
            held: None,
            fault: None,
            live: None,
            words_at_ms: (self.now_ms)(),
            is_waiting: false,
            wait_since_ms: None,
            partial_at_ms: 0,
            level_at_ms: 0,
            peak: 0.0,
        }));
        let id = {
            let mut inner = lock(&self.inner);
            if inner.slot.is_some() {
                return Err(VoiceError::BusyInOtherWindow);
            }
            if let Some(listen) = inner.listen.as_ref() {
                if listen.window_label != window_label {
                    return Err(VoiceError::BusyInOtherWindow);
                }
                return Ok(StartedListening {
                    listen_id: listen.id.clone(),
                    is_new: false,
                });
            }
            inner.next += 1;
            let id = format!("voice-listen-{}", inner.next);
            inner.listen = Some(Listen {
                id: id.clone(),
                window_label: window_label.to_string(),
                language: language.to_string(),
                vocabulary: vocabulary_of(vocabulary),
                words: words_of(words),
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
        if self.attach_capture(&id, capture)? {
            self.listen_event(window_label, &id, ListenState::Listening, None);
        }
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
        heard.held = None;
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
        self.pause_listen(id, None);
        Ok(())
    }

    fn pause_listen(&self, id: &str, hold: Option<HoldStart>) {
        let is_for_hold = hold.is_some();
        let (capture, window_label) = {
            let mut inner = lock(&self.inner);
            let Some(listen) = inner.listen.as_mut().filter(|listen| listen.id == id) else {
                return;
            };
            if listen.is_paused {
                listen.is_paused_for_hold = listen.is_paused_for_hold && is_for_hold;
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
            let flushed = guard.endpoint.flush();
            match hold {
                Some(hold) => {
                    let before = flushed.and_then(|phrase| phrase.until(hold.mark_ms));
                    guard.held = before.or(guard.held.take());
                }
                None => guard.ready.extend(flushed),
            }
        }
        self.listen_event(&window_label, id, ListenState::Paused, None);
    }

    pub(crate) fn listen_resume(&self, id: &str, window_label: &str) -> Result<(), VoiceError> {
        self.listen_owned(id, window_label)?;
        if self.resumes_after_hold(id) {
            return Ok(());
        }
        self.hush_reply();
        self.resume_listen(id)
    }

    fn resumes_after_hold(&self, id: &str) -> bool {
        let mut inner = lock(&self.inner);
        if inner.slot.is_none() {
            return false;
        }
        let Some(listen) = inner.listen.as_mut().filter(|listen| listen.id == id) else {
            return false;
        };
        listen.is_paused_for_hold = listen.is_paused;
        true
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
        if self.attach_capture(id, capture)? {
            self.listen_event(&window_label, id, ListenState::Listening, None);
        }
        Ok(())
    }

    fn attach_capture(&self, id: &str, capture: Box<dyn Capture>) -> Result<bool, VoiceError> {
        let mut inner = lock(&self.inner);
        let Some(listen) = inner.listen.as_mut().filter(|listen| listen.id == id) else {
            drop(inner);
            capture.stop();
            return Err(VoiceError::Cancelled);
        };
        if listen.is_paused {
            drop(inner);
            capture.stop();
            return Ok(false);
        }
        let replaced = listen.capture.replace(capture);
        drop(inner);
        if let Some(old) = replaced {
            old.stop();
        }
        Ok(true)
    }

    pub(super) fn listen_yield_to_hold(
        &self,
        window_label: &str,
        mark_ms: Option<i64>,
    ) -> Result<(), VoiceError> {
        let (id, is_own) = {
            let inner = lock(&self.inner);
            let Some(listen) = inner.listen.as_ref() else {
                return Ok(());
            };
            let is_own = listen.window_label == window_label;
            if !is_own && !listen.is_paused {
                return Err(VoiceError::BusyInOtherWindow);
            }
            (listen.id.clone(), is_own)
        };
        if !is_own {
            self.listen_close(&id, ListenStop::Moved);
            return Ok(());
        }
        self.pause_listen(&id, Some(HoldStart { mark_ms }));
        Ok(())
    }

    pub(crate) fn listen_wait(
        &self,
        id: &str,
        window_label: &str,
        is_waiting: bool,
    ) -> Result<(), VoiceError> {
        self.listen_owned(id, window_label)?;
        let heard = {
            let inner = lock(&self.inner);
            let Some(listen) = inner.listen.as_ref().filter(|listen| listen.id == id) else {
                return Err(VoiceError::UnknownCapture);
            };
            Arc::clone(&listen.heard)
        };
        let now = (self.now_ms)();
        let mut guard = lock(&heard);
        if guard.is_held_open(now) {
            guard.words_at_ms = now;
        }
        guard.is_waiting = is_waiting;
        if is_waiting && guard.wait_since_ms.is_none() {
            guard.wait_since_ms = Some(now);
        }
        Ok(())
    }

    fn hold_started_at(&self) -> Option<i64> {
        lock(&self.inner)
            .slot
            .as_ref()
            .map(|slot| slot.started_at_ms)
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
        if (self.is_meeting_recording)() {
            self.listen_close(id, ListenStop::Meeting);
            return false;
        }
        let hold_started_at = self.hold_started_at();
        let is_hold_settled = hold_started_at
            .is_none_or(|started_at| (self.now_ms)() - started_at >= LISTEN_HOLD_SETTLE_MS);
        if is_hold_settled {
            lock(&heard).release_held();
        }
        loop {
            let next = lock(&heard).ready.pop_front();
            let Some(phrase) = next else {
                break;
            };
            self.hear_phrase(id, &window_label, &heard, phrase);
            if !self.is_listening(id) {
                return false;
            }
        }
        self.drop_gone_bubble(id, &window_label, &heard);
        self.hear_partial(id, &window_label, &heard);
        if !self.is_listening(id) {
            return false;
        }
        let is_quiet = {
            let mut guard = lock(&heard);
            let now = (self.now_ms)();
            if guard.is_held_open(now) {
                guard.words_at_ms = now;
            }
            !guard.is_saying(now)
                && guard.ready.is_empty()
                && now - guard.words_at_ms >= LISTEN_QUIET_MS
        };
        if is_quiet {
            self.listen_close(id, ListenStop::Quiet);
            return false;
        }
        true
    }

    fn request_of(&self, id: &str, samples: Vec<f32>, is_partial: bool) -> Option<CommandRequest> {
        let inner = lock(&self.inner);
        let listen = inner.listen.as_ref().filter(|listen| listen.id == id)?;
        Some(CommandRequest {
            samples,
            language: listen.language.clone(),
            vocabulary: listen.vocabulary.clone(),
            words: listen.words.clone(),
            offered: listen.offered.clone(),
            settled: listen.settled.clone(),
            is_partial,
        })
    }

    fn language_of(&self, id: &str) -> Option<String> {
        let inner = lock(&self.inner);
        let listen = inner.listen.as_ref().filter(|listen| listen.id == id)?;
        Some(listen.language.clone())
    }

    fn hear_partial(&self, id: &str, window_label: &str, heard: &Arc<Mutex<Heard>>) {
        let now = (self.now_ms)();
        let phrase = {
            let mut guard = lock(heard);
            if now - guard.partial_at_ms < PARTIAL_EVERY_MS as i64 {
                return;
            }
            let Some(phrase) = guard.endpoint.peek() else {
                return;
            };
            let is_new = guard
                .live
                .as_ref()
                .is_none_or(|live| live.seq != phrase.seq);
            if is_new {
                guard.live = Some(Live {
                    seq: phrase.seq,
                    started_at_ms: phrase.spoken_at_ms,
                    partial_samples: 0,
                    is_shown: false,
                    commits: Commits::default(),
                });
                guard.partial_at_ms = now;
                return;
            }
            let Some(live) = guard.live.as_mut() else {
                return;
            };
            if phrase.samples.len() < MIN_SPEECH_SAMPLES
                || phrase.samples.len() == live.partial_samples
            {
                return;
            }
            live.partial_samples = phrase.samples.len();
            phrase
        };
        let Some(request) = self.request_of(id, phrase.samples.clone(), true) else {
            return;
        };
        let language = request.language.clone();
        let outcome = self.speech.transcribe(request);
        lock(heard).partial_at_ms = (self.now_ms)();
        if !self.is_listening(id) {
            return;
        }
        let Ok(spoken) = outcome else {
            return;
        };
        if spoken.text.is_empty() {
            return;
        }
        let words = {
            let mut guard = lock(heard);
            if guard.endpoint.seq_in_phrase() != Some(phrase.seq) {
                return;
            }
            let Some(live) = guard.live.as_mut().filter(|live| live.seq == phrase.seq) else {
                return;
            };
            live.is_shown = true;
            live.commits.advance(&spoken.text)
        };
        self.events.transcript(
            window_label,
            &TranscriptPayload {
                capture_id: id.to_string(),
                committed: words.committed,
                pending_words: words.pending_words,
                language,
                settled: None,
                is_final: false,
                phrase: Some(PhraseInfo {
                    id: phrase_id(id, phrase.seq),
                    started_at_ms: phrase.spoken_at_ms,
                    ended_at_ms: phrase.ended_at_ms,
                }),
                is_over_reply: false,
                error: None,
            },
        );
    }

    fn drop_gone_bubble(&self, id: &str, window_label: &str, heard: &Arc<Mutex<Heard>>) {
        let gone = {
            let mut guard = lock(heard);
            let seq = guard.live.as_ref().map(|live| live.seq);
            let is_open = seq.is_some_and(|seq| {
                guard.endpoint.seq_in_phrase() == Some(seq)
                    || guard.ready.iter().any(|phrase| phrase.seq == seq)
                    || guard.held.as_ref().is_some_and(|phrase| phrase.seq == seq)
            });
            match is_open {
                true => None,
                false => guard.live.take(),
            }
        };
        let Some(live) = gone.filter(|live| live.is_shown) else {
            return;
        };
        let Some(language) = self.language_of(id) else {
            return;
        };
        self.emit_dropped(
            id,
            window_label,
            language,
            PhraseInfo {
                id: phrase_id(id, live.seq),
                started_at_ms: live.started_at_ms,
                ended_at_ms: (self.now_ms)(),
            },
        );
    }

    fn emit_dropped(&self, id: &str, window_label: &str, language: String, info: PhraseInfo) {
        self.events.transcript(
            window_label,
            &TranscriptPayload {
                capture_id: id.to_string(),
                committed: String::new(),
                pending_words: String::new(),
                language,
                settled: None,
                is_final: true,
                phrase: Some(info),
                is_over_reply: false,
                error: None,
            },
        );
    }

    fn hear_phrase(&self, id: &str, window_label: &str, heard: &Arc<Mutex<Heard>>, phrase: Phrase) {
        let was_shown = {
            let mut guard = lock(heard);
            let is_live = guard
                .live
                .as_ref()
                .is_some_and(|live| live.seq == phrase.seq);
            match is_live {
                true => guard.live.take().is_some_and(|live| live.is_shown),
                false => false,
            }
        };
        let is_over_reply = phrase.is_over_reply;
        let info = PhraseInfo {
            id: phrase_id(id, phrase.seq),
            started_at_ms: phrase.spoken_at_ms,
            ended_at_ms: phrase.ended_at_ms,
        };
        let Some(language) = self.language_of(id) else {
            return;
        };
        let outcome = match phrase.samples.len() < MIN_SPEECH_SAMPLES {
            true => Err(Unheard::Superseded),
            false => {
                let Some(request) = self.request_of(id, phrase.samples, false) else {
                    return;
                };
                self.speech.transcribe(request)
            }
        };
        if !self.is_listening(id) {
            return;
        }
        let payload = match outcome {
            Ok(spoken) if !spoken.text.is_empty() => {
                let now = (self.now_ms)();
                let mut guard = lock(heard);
                guard.words_at_ms = now;
                guard.wait_since_ms = guard.is_waiting.then_some(now);
                drop(guard);
                TranscriptPayload {
                    capture_id: id.to_string(),
                    committed: spoken.text,
                    pending_words: String::new(),
                    language: spoken.language.unwrap_or(language),
                    settled: spoken.settled,
                    is_final: true,
                    phrase: Some(info),
                    is_over_reply,
                    error: None,
                }
            }
            Ok(_) | Err(Unheard::Superseded) => {
                if was_shown {
                    self.emit_dropped(id, window_label, language, info);
                }
                return;
            }
            Err(Unheard::Failed(message)) => TranscriptPayload {
                capture_id: id.to_string(),
                committed: String::new(),
                pending_words: String::new(),
                language,
                settled: None,
                is_final: true,
                phrase: Some(info),
                is_over_reply: false,
                error: Some(message),
            },
        };
        self.events.transcript(window_label, &payload);
    }
}

fn phrase_id(listen_id: &str, seq: u64) -> String {
    let number = listen_id.trim_start_matches("voice-listen-");
    format!("voice-phrase-{number}-{seq}")
}
