use std::collections::VecDeque;
use std::sync::{Arc, Mutex, MutexGuard};

use self::gate::Gate;
use self::listen::Listen;
use super::commit::Commits;
use super::endpoint::is_speech_at;
use super::error::VoiceError;
use super::ports::{ReplySound, VoiceEvents, VoiceSpeech};
use super::types::{
    is_spoken_language, is_voice_language, level_of, vocabulary_of, words_of, MicState,
    MutedInterval, Readiness, TranscriptPayload, Unheard, LEVEL_EVERY_MS, MAX_AWAITED,
    MAX_CAPTURE_SAMPLES, MAX_MUTED_INTERVALS, MIN_SPEECH_SAMPLES,
};
use crate::meeting_recorder::capture::{
    Capture, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel,
};
use crate::transcribe::link::{CommandRequest, LanguageWords};

#[derive(Default)]
struct Heard {
    samples: Vec<f32>,
    fault: Option<CaptureFault>,
    level_at_ms: i64,
    peak: f32,
    is_quiet: bool,
    reopened_at: Option<usize>,
}

struct Meter {
    gate: Gate,
    events: Arc<dyn VoiceEvents>,
    window_label: String,
    now_ms: fn() -> i64,
}

pub(crate) use self::listen::ListenParams;

struct Slot {
    id: String,
    window_label: String,
    language: String,
    vocabulary: Vec<String>,
    words: LanguageWords,
    offered: Vec<String>,
    settled: Option<String>,
    heard: Arc<Mutex<Heard>>,
    capture: Option<Box<dyn Capture>>,
    started_at_ms: i64,
    has_ticker: bool,
    partial_samples: usize,
    commits: Commits,
    is_quiet: bool,
    listen_mark_ms: Option<i64>,
}

#[derive(Default)]
struct Inner {
    slot: Option<Slot>,
    latest: Option<String>,
    awaited: Vec<String>,
    next: u64,
    muted: VecDeque<MutedInterval>,
    listen: Option<Listen>,
}

impl Inner {
    fn be_latest(&mut self, id: &str, awaited: Vec<String>) {
        self.latest = Some(id.to_string());
        self.awaited = awaited;
        self.awaited.truncate(MAX_AWAITED);
    }
}

pub(crate) struct CapturesParams {
    pub backend: Arc<dyn CaptureBackend>,
    pub speech: Arc<dyn VoiceSpeech>,
    pub events: Arc<dyn VoiceEvents>,
    pub reply: Arc<dyn ReplySound>,
    pub now_ms: fn() -> i64,
    pub is_meeting_recording: Arc<dyn Fn() -> bool + Send + Sync>,
}

pub(crate) struct Captures {
    backend: Arc<dyn CaptureBackend>,
    speech: Arc<dyn VoiceSpeech>,
    events: Arc<dyn VoiceEvents>,
    reply: Arc<dyn ReplySound>,
    now_ms: fn() -> i64,
    is_meeting_recording: Arc<dyn Fn() -> bool + Send + Sync>,
    inner: Mutex<Inner>,
}

pub(crate) struct StartParams<'a> {
    pub window_label: &'a str,
    pub language: &'a str,
    pub vocabulary: Vec<String>,
    pub words: LanguageWords,
    pub offered: Vec<String>,
    pub settled: Option<String>,
    pub is_quiet: bool,
    pub awaited: Vec<String>,
}

pub(crate) struct Closing {
    captures: Arc<Captures>,
    slot: Slot,
}

pub(crate) struct Pending {
    captures: Arc<Captures>,
    id: String,
    window_label: String,
    language: String,
    vocabulary: Vec<String>,
    words: LanguageWords,
    offered: Vec<String>,
    settled: Option<String>,
    samples: Vec<f32>,
    is_over_reply: bool,
    fault: Option<CaptureFault>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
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
                    guard.reopened_at = Some(guard.samples.len());
                }
                let room = MAX_CAPTURE_SAMPLES.saturating_sub(guard.samples.len());
                guard.samples.extend(samples.iter().take(room));
                guard.peak = guard.peak.max(level);
                let is_due = !guard.is_quiet && now - guard.level_at_ms >= LEVEL_EVERY_MS;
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

fn error_of(fault: CaptureFault) -> VoiceError {
    match fault {
        CaptureFault::Denied => VoiceError::Denied,
        CaptureFault::NotAvailable => {
            VoiceError::Unavailable("no microphone is available on this Mac".to_string())
        }
        CaptureFault::DeviceLost(message) | CaptureFault::Failed(message) => {
            VoiceError::Failed(message)
        }
    }
}

impl Captures {
    pub(crate) fn new(params: CapturesParams) -> Arc<Self> {
        Arc::new(Captures {
            backend: params.backend,
            speech: params.speech,
            events: params.events,
            reply: params.reply,
            now_ms: params.now_ms,
            is_meeting_recording: params.is_meeting_recording,
            inner: Mutex::new(Inner::default()),
        })
    }

    #[cfg_attr(not(test), allow(dead_code))]
    pub(crate) fn muted_intervals(&self) -> Vec<MutedInterval> {
        lock(&self.inner).muted.iter().copied().collect()
    }

    pub(crate) fn start(&self, params: StartParams<'_>) -> Result<String, VoiceError> {
        let StartParams {
            window_label,
            language,
            vocabulary,
            words,
            offered,
            settled,
            is_quiet,
            awaited,
        } = params;
        if !is_voice_language(language) {
            return Err(VoiceError::InvalidLanguage);
        }
        self.hush_reply();
        let heard = Arc::new(Mutex::new(Heard {
            is_quiet,
            ..Heard::default()
        }));
        let id = {
            let mut inner = lock(&self.inner);
            if let Some(slot) = inner.slot.as_ref() {
                if slot.window_label == window_label {
                    return Ok(slot.id.clone());
                }
                return Err(VoiceError::BusyInOtherWindow);
            }
            match self.speech.readiness() {
                Readiness::Ready => {}
                Readiness::Downloading => {
                    drop(inner);
                    if !is_quiet {
                        self.events.mic_state(window_label, MicState::Downloading);
                    }
                    return Err(VoiceError::ModelDownloading);
                }
                Readiness::Unavailable(message) => return Err(VoiceError::Unavailable(message)),
            }
            if !is_quiet && inner.listen.is_some() {
                drop(inner);
                self.listen_yield_to_hold(window_label, None)?;
                inner = lock(&self.inner);
                if inner.slot.is_some() {
                    return Err(VoiceError::BusyInOtherWindow);
                }
            }
            inner.next += 1;
            let id = format!("voice-capture-{}", inner.next);
            if !is_quiet {
                inner.be_latest(&id, awaited);
            }
            let listen_mark_ms = inner.listen.as_ref().map(Listen::heard_until_ms);
            inner.slot = Some(Slot {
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
                started_at_ms: (self.now_ms)(),
                has_ticker: false,
                partial_samples: 0,
                commits: Commits::default(),
                is_quiet,
                listen_mark_ms,
            });
            id
        };
        let meter = self.meter_of(window_label);
        let opened = self.backend.start(Channel::Mic, sink_of(heard, meter));
        let capture = match opened {
            Ok(capture) => capture,
            Err(fault) => {
                self.release(&id);
                self.listen_after_hold();
                let error = error_of(fault);
                if is_quiet {
                    return Err(error);
                }
                let state = match error {
                    VoiceError::Denied => MicState::Blocked,
                    _ => MicState::Ready,
                };
                self.events.mic_state(window_label, state);
                return Err(error);
            }
        };
        let mut inner = lock(&self.inner);
        let Some(slot) = inner.slot.as_mut().filter(|slot| slot.id == id) else {
            drop(inner);
            capture.stop();
            return Err(VoiceError::Cancelled);
        };
        slot.capture = Some(capture);
        drop(inner);
        if !is_quiet {
            self.events.mic_state(window_label, MicState::Listening);
        }
        Ok(id)
    }

    pub(crate) fn hush_reply(&self) {
        self.reply.hush();
    }

    fn meter_of(&self, window_label: &str) -> Meter {
        Meter {
            gate: Gate {
                reply: Arc::clone(&self.reply),
            },
            events: Arc::clone(&self.events),
            window_label: window_label.to_string(),
            now_ms: self.now_ms,
        }
    }

    pub(crate) fn is_holding(&self) -> bool {
        lock(&self.inner).slot.is_some()
    }

    pub(crate) fn has_listen(&self) -> bool {
        lock(&self.inner).listen.is_some()
    }

    fn release(&self, id: &str) {
        let mut inner = lock(&self.inner);
        if inner.slot.as_ref().is_some_and(|slot| slot.id == id) {
            inner.slot = None;
        }
        if inner.latest.as_deref() == Some(id) {
            inner.latest = None;
        }
    }

    fn take_slot(&self, id: &str) -> Option<Slot> {
        let mut inner = lock(&self.inner);
        if !inner.slot.as_ref().is_some_and(|slot| slot.id == id) {
            return None;
        }
        let slot = inner.slot.take()?;
        if inner.muted.len() >= MAX_MUTED_INTERVALS {
            inner.muted.pop_front();
        }
        inner.muted.push_back(MutedInterval {
            started_at_ms: slot.started_at_ms,
            ended_at_ms: (self.now_ms)(),
        });
        Some(slot)
    }

    #[cfg(test)]
    pub(crate) fn stop(self: &Arc<Self>, id: &str) -> Result<Pending, VoiceError> {
        Ok(self.close(id)?.after(|| {}))
    }

    pub(crate) fn close(self: &Arc<Self>, id: &str) -> Result<Closing, VoiceError> {
        let Some(slot) = self.take_slot(id) else {
            return Err(VoiceError::UnknownCapture);
        };
        self.events.mic_state(&slot.window_label, MicState::Working);
        Ok(Closing {
            captures: Arc::clone(self),
            slot,
        })
    }

    pub(crate) fn warm(&self) {
        self.speech.warm();
    }

    pub(crate) fn cancel(&self, id: &str) {
        self.drop_hold(id);
    }

    fn drop_hold(&self, id: &str) -> Option<Slot> {
        let mut slot = self.take_slot(id)?;
        if let Some(capture) = slot.capture.take() {
            capture.stop();
        }
        lock(&slot.heard).samples = Vec::new();
        self.listen_after_hold();
        if !slot.is_quiet {
            self.events.mic_state(&slot.window_label, MicState::Ready);
        }
        Some(slot)
    }

    pub(crate) fn cancel_window(&self, window_label: &str) {
        let id = lock(&self.inner)
            .slot
            .as_ref()
            .filter(|slot| slot.window_label == window_label)
            .map(|slot| slot.id.clone());
        if let Some(id) = id {
            self.cancel(&id);
        }
        self.listen_cancel_window(window_label);
    }

    fn take_awaited(&self, id: &str) -> bool {
        let mut inner = lock(&self.inner);
        let Some(at) = inner.awaited.iter().position(|awaited| awaited == id) else {
            return false;
        };
        inner.awaited.remove(at);
        true
    }

    fn is_latest(&self, id: &str) -> bool {
        lock(&self.inner).latest.as_deref() == Some(id)
    }

    fn is_live(&self, id: &str) -> bool {
        lock(&self.inner)
            .slot
            .as_ref()
            .is_some_and(|slot| slot.id == id)
    }

    pub(crate) fn claim_ticker(&self, id: &str) -> bool {
        let mut inner = lock(&self.inner);
        let Some(slot) = inner.slot.as_mut().filter(|slot| slot.id == id) else {
            return false;
        };
        if slot.has_ticker {
            return false;
        }
        slot.has_ticker = true;
        true
    }

    pub(crate) fn partial(&self, id: &str) -> bool {
        let (window_label, request) = {
            let mut inner = lock(&self.inner);
            let Some(slot) = inner.slot.as_mut().filter(|slot| slot.id == id) else {
                return false;
            };
            let samples = lock(&slot.heard).samples.clone();
            if samples.len() < MIN_SPEECH_SAMPLES || samples.len() == slot.partial_samples {
                return true;
            }
            slot.partial_samples = samples.len();
            let request = CommandRequest {
                samples,
                language: slot.language.clone(),
                vocabulary: slot.vocabulary.clone(),
                words: slot.words.clone(),
                offered: slot.offered.clone(),
                settled: slot.settled.clone(),
                is_partial: true,
            };
            (slot.window_label.clone(), request)
        };
        let language = request.language.clone();
        let heard = self.speech.transcribe(request);
        let Ok(spoken) = heard else {
            return self.is_live(id);
        };
        if spoken.text.is_empty() {
            return self.is_live(id);
        }
        let heard = {
            let mut inner = lock(&self.inner);
            let Some(slot) = inner.slot.as_mut().filter(|slot| slot.id == id) else {
                return false;
            };
            slot.commits.advance(&spoken.text)
        };
        let payload = TranscriptPayload {
            capture_id: id.to_string(),
            committed: heard.committed,
            pending_words: heard.pending_words,
            language,
            settled: None,
            is_final: false,
            phrase: None,
            is_over_reply: false,
            error: None,
        };
        self.events.transcript(&window_label, &payload);
        true
    }
}

impl Closing {
    pub(crate) fn after(self, last_words: impl FnOnce()) -> Pending {
        let Closing { captures, mut slot } = self;
        last_words();
        if let Some(capture) = slot.capture.take() {
            capture.stop();
        }
        captures.listen_after_hold();
        let mut heard = lock(&slot.heard);
        let is_over_reply = heard
            .reopened_at
            .is_some_and(|from| is_speech_at(&heard.samples, from));
        let samples = std::mem::take(&mut heard.samples);
        let fault = heard.fault.take();
        drop(heard);
        Pending {
            captures,
            id: slot.id,
            window_label: slot.window_label,
            language: slot.language,
            vocabulary: slot.vocabulary,
            words: slot.words,
            offered: slot.offered,
            settled: slot.settled,
            samples,
            is_over_reply,
            fault,
        }
    }
}

impl Pending {
    pub(crate) fn run(self) {
        let Pending {
            captures,
            id,
            window_label,
            language,
            vocabulary,
            words,
            offered,
            settled,
            samples,
            is_over_reply,
            fault,
        } = self;
        let outcome = match (samples.len() < MIN_SPEECH_SAMPLES, fault) {
            (true, Some(fault)) => Err(Unheard::Failed(error_of(fault).to_string())),
            (true, None) => Ok(None),
            (false, _) => captures
                .speech
                .transcribe(CommandRequest {
                    samples,
                    language: language.clone(),
                    vocabulary,
                    words,
                    offered,
                    settled,
                    is_partial: false,
                })
                .map(Some),
        };
        let is_latest = captures.is_latest(&id);
        if !captures.take_awaited(&id) && !is_latest {
            return;
        }
        let payload = match outcome {
            Ok(Some(spoken)) => TranscriptPayload {
                capture_id: id,
                committed: spoken.text,
                pending_words: String::new(),
                language: spoken.language.unwrap_or(language),
                settled: spoken.settled,
                is_final: true,
                phrase: None,
                is_over_reply,
                error: None,
            },
            Ok(None) => TranscriptPayload {
                capture_id: id,
                committed: String::new(),
                pending_words: String::new(),
                language,
                settled: None,
                is_final: true,
                phrase: None,
                is_over_reply: false,
                error: None,
            },
            Err(Unheard::Superseded) => TranscriptPayload {
                capture_id: id,
                committed: String::new(),
                pending_words: String::new(),
                language,
                settled: None,
                is_final: true,
                phrase: None,
                is_over_reply: false,
                error: None,
            },
            Err(Unheard::Failed(message)) => TranscriptPayload {
                capture_id: id,
                committed: String::new(),
                pending_words: String::new(),
                language,
                settled: None,
                is_final: true,
                phrase: None,
                is_over_reply: false,
                error: Some(message),
            },
        };
        captures.events.transcript(&window_label, &payload);
        if is_latest {
            captures.events.mic_state(&window_label, MicState::Ready);
        }
    }
}

mod gate;
mod keep;
mod listen;
mod watch;

#[cfg(test)]
mod gate_tests;
#[cfg(test)]
mod keep_tests;
#[cfg(test)]
mod listen_guard_tests;
#[cfg(test)]
mod listen_tests;
#[cfg(test)]
mod rig;
#[cfg(test)]
mod tests;
#[cfg(test)]
mod watch_tests;
