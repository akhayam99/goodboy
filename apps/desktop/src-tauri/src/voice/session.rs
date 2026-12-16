use std::collections::VecDeque;
use std::sync::{Arc, Mutex, MutexGuard};

use super::error::VoiceError;
use super::ports::{VoiceEvents, VoiceSpeech};
use super::types::{
    is_voice_language, level_of, partial_language, vocabulary_of, MicState, MutedInterval,
    Readiness, Spoken, TranscriptPayload, Unheard, AUTO_LANGUAGE, LEVEL_EVERY_MS,
    MAX_CAPTURE_SAMPLES, MAX_MUTED_INTERVALS, MIN_SPEECH_SAMPLES,
};
use crate::meeting_recorder::capture::{
    Capture, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel,
};
use crate::transcribe::link::CommandRequest;

#[derive(Default)]
struct Heard {
    samples: Vec<f32>,
    fault: Option<CaptureFault>,
    level_at_ms: i64,
    peak: f32,
}

struct Meter {
    events: Arc<dyn VoiceEvents>,
    window_label: String,
    now_ms: fn() -> i64,
}

struct Slot {
    id: String,
    window_label: String,
    language: String,
    vocabulary: Vec<String>,
    heard: Arc<Mutex<Heard>>,
    capture: Option<Box<dyn Capture>>,
    started_at_ms: i64,
    has_ticker: bool,
    partial_samples: usize,
}

#[derive(Default)]
struct Inner {
    slot: Option<Slot>,
    latest: Option<String>,
    next: u64,
    muted: VecDeque<MutedInterval>,
    heard_language: Option<String>,
}

pub(crate) struct CapturesParams {
    pub backend: Arc<dyn CaptureBackend>,
    pub speech: Arc<dyn VoiceSpeech>,
    pub events: Arc<dyn VoiceEvents>,
    pub now_ms: fn() -> i64,
}

pub(crate) struct Captures {
    backend: Arc<dyn CaptureBackend>,
    speech: Arc<dyn VoiceSpeech>,
    events: Arc<dyn VoiceEvents>,
    now_ms: fn() -> i64,
    inner: Mutex<Inner>,
}

pub(crate) struct StartParams<'a> {
    pub window_label: &'a str,
    pub language: &'a str,
    pub vocabulary: Vec<String>,
}

pub(crate) struct Pending {
    captures: Arc<Captures>,
    id: String,
    window_label: String,
    language: String,
    vocabulary: Vec<String>,
    samples: Vec<f32>,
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
            let level = level_of(&samples);
            let due_peak = {
                let mut guard = lock(&heard);
                let room = MAX_CAPTURE_SAMPLES.saturating_sub(guard.samples.len());
                guard.samples.extend(samples.into_iter().take(room));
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
            now_ms: params.now_ms,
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
        } = params;
        if !is_voice_language(language) {
            return Err(VoiceError::InvalidLanguage);
        }
        let heard = Arc::new(Mutex::new(Heard::default()));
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
                    self.events.mic_state(window_label, MicState::Downloading);
                    return Err(VoiceError::ModelDownloading);
                }
                Readiness::Unavailable(message) => return Err(VoiceError::Unavailable(message)),
            }
            inner.next += 1;
            let id = format!("voice-capture-{}", inner.next);
            inner.latest = Some(id.clone());
            inner.slot = Some(Slot {
                id: id.clone(),
                window_label: window_label.to_string(),
                language: language.to_string(),
                vocabulary: vocabulary_of(vocabulary),
                heard: Arc::clone(&heard),
                capture: None,
                started_at_ms: (self.now_ms)(),
                has_ticker: false,
                partial_samples: 0,
            });
            id
        };
        let meter = Meter {
            events: Arc::clone(&self.events),
            window_label: window_label.to_string(),
            now_ms: self.now_ms,
        };
        let opened = self.backend.start(Channel::Mic, sink_of(heard, meter));
        let capture = match opened {
            Ok(capture) => capture,
            Err(fault) => {
                self.release(&id);
                let error = error_of(fault);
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
        self.events.mic_state(window_label, MicState::Listening);
        Ok(id)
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

    pub(crate) fn stop(self: &Arc<Self>, id: &str) -> Result<Pending, VoiceError> {
        let Some(mut slot) = self.take_slot(id) else {
            return Err(VoiceError::UnknownCapture);
        };
        if let Some(capture) = slot.capture.take() {
            capture.stop();
        }
        self.events.mic_state(&slot.window_label, MicState::Working);
        let mut heard = lock(&slot.heard);
        Ok(Pending {
            captures: Arc::clone(self),
            id: slot.id.clone(),
            window_label: slot.window_label.clone(),
            language: slot.language.clone(),
            vocabulary: slot.vocabulary.clone(),
            samples: std::mem::take(&mut heard.samples),
            fault: heard.fault.take(),
        })
    }

    pub(crate) fn cancel(&self, id: &str) {
        let Some(mut slot) = self.take_slot(id) else {
            return;
        };
        if let Some(capture) = slot.capture.take() {
            capture.stop();
        }
        lock(&slot.heard).samples = Vec::new();
        self.events.mic_state(&slot.window_label, MicState::Ready);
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

    fn remember_language(&self, chosen: &str, spoken: &Spoken) {
        if chosen != AUTO_LANGUAGE {
            return;
        }
        let Some(language) = spoken.language.as_ref() else {
            return;
        };
        lock(&self.inner).heard_language = Some(language.clone());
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
            let heard_language = inner.heard_language.clone();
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
                language: partial_language(&slot.language, heard_language.as_deref()),
                vocabulary: slot.vocabulary.clone(),
                is_partial: true,
            };
            (slot.window_label.clone(), request)
        };
        let language = request.language.clone();
        let heard = self.speech.transcribe(request);
        if !self.is_live(id) {
            return false;
        }
        let Ok(spoken) = heard else {
            return true;
        };
        if spoken.text.is_empty() {
            return true;
        }
        let payload = TranscriptPayload {
            capture_id: id.to_string(),
            text: spoken.text,
            language,
            is_final: false,
            error: None,
        };
        self.events.transcript(&window_label, &payload);
        true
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
            samples,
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
                    is_partial: false,
                })
                .map(Some),
        };
        if !captures.is_latest(&id) {
            return;
        }
        if let Ok(Some(spoken)) = outcome.as_ref() {
            captures.remember_language(&language, spoken);
        }
        let payload = match outcome {
            Ok(Some(spoken)) => TranscriptPayload {
                capture_id: id,
                text: spoken.text,
                language: spoken.language.unwrap_or(language),
                is_final: true,
                error: None,
            },
            Ok(None) => TranscriptPayload {
                capture_id: id,
                text: String::new(),
                language,
                is_final: true,
                error: None,
            },
            Err(Unheard::Superseded) => TranscriptPayload {
                capture_id: id,
                text: String::new(),
                language,
                is_final: true,
                error: None,
            },
            Err(Unheard::Failed(message)) => TranscriptPayload {
                capture_id: id,
                text: String::new(),
                language,
                is_final: true,
                error: Some(message),
            },
        };
        captures.events.transcript(&window_label, &payload);
        captures.events.mic_state(&window_label, MicState::Ready);
    }
}

#[cfg(test)]
mod tests;
