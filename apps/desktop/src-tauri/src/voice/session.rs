use std::collections::VecDeque;
use std::sync::{Arc, Mutex, MutexGuard};

use super::error::VoiceError;
use super::ports::{VoiceEvents, VoiceSpeech};
use super::types::{
    is_voice_language, MicState, MutedInterval, Readiness, TranscriptPayload, MAX_CAPTURE_SAMPLES,
    MAX_MUTED_INTERVALS, MIN_SPEECH_SAMPLES,
};
use crate::meeting_recorder::capture::{
    Capture, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel,
};

#[derive(Default)]
struct Heard {
    samples: Vec<f32>,
    fault: Option<CaptureFault>,
}

struct Slot {
    id: String,
    window_label: String,
    language: String,
    heard: Arc<Mutex<Heard>>,
    capture: Option<Box<dyn Capture>>,
    started_at_ms: i64,
}

#[derive(Default)]
struct Inner {
    slot: Option<Slot>,
    latest: Option<String>,
    next: u64,
    muted: VecDeque<MutedInterval>,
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
}

pub(crate) struct Pending {
    captures: Arc<Captures>,
    id: String,
    window_label: String,
    language: String,
    samples: Vec<f32>,
    fault: Option<CaptureFault>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn sink_of(heard: Arc<Mutex<Heard>>) -> CaptureSink {
    Arc::new(move |event| match event {
        CaptureEvent::Samples(Channel::Mic, samples) => {
            let mut guard = lock(&heard);
            let room = MAX_CAPTURE_SAMPLES.saturating_sub(guard.samples.len());
            guard.samples.extend(samples.into_iter().take(room));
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
                heard: Arc::clone(&heard),
                capture: None,
                started_at_ms: (self.now_ms)(),
            });
            id
        };
        let opened = self.backend.start(Channel::Mic, sink_of(heard));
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
}

impl Pending {
    pub(crate) fn run(self) {
        let Pending {
            captures,
            id,
            window_label,
            language,
            samples,
            fault,
        } = self;
        let outcome = match (samples.len() < MIN_SPEECH_SAMPLES, fault) {
            (true, Some(fault)) => Err(error_of(fault).to_string()),
            (true, None) => Ok(None),
            (false, _) => captures.speech.transcribe(samples, &language).map(Some),
        };
        if !captures.is_latest(&id) {
            return;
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
            Err(message) => TranscriptPayload {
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
