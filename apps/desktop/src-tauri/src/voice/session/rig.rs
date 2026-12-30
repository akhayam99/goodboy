use std::sync::atomic::{AtomicBool, AtomicI64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use super::{Captures, CapturesParams, StartParams};
use crate::meeting_recorder::capture::{
    Capture, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel, SAMPLE_RATE,
};
use crate::transcribe::link::CommandRequest;
use crate::voice::error::VoiceError;
use crate::voice::ports::{ReplySound, VoiceEvents, VoiceSpeech};
use crate::voice::types::{
    ListenStatePayload, MicState, Readiness, Spoken, TranscriptPayload, Unheard,
};

pub(super) static CLOCK: AtomicI64 = AtomicI64::new(1_000);

pub(super) fn tick() -> i64 {
    CLOCK.fetch_add(10, Ordering::SeqCst)
}

pub(super) type Hook = Box<dyn FnOnce() + Send>;

pub(super) struct FakeCapture {
    is_stopped: Arc<AtomicBool>,
    live: Arc<AtomicUsize>,
}

impl Capture for FakeCapture {
    fn stop(self: Box<Self>) {
        self.is_stopped.store(true, Ordering::SeqCst);
        self.live.fetch_sub(1, Ordering::SeqCst);
    }
}

#[derive(Default)]
pub(super) struct FakeMic {
    pub(super) fault: Mutex<Option<CaptureFault>>,
    pub(super) sink: Mutex<Option<CaptureSink>>,
    pub(super) is_stopped: Arc<AtomicBool>,
    pub(super) opened: AtomicUsize,
    pub(super) live: Arc<AtomicUsize>,
    pub(super) hook: Mutex<Option<Hook>>,
}

impl FakeMic {
    pub(super) fn say(&self, seconds: f32) {
        let samples = vec![0.1; (seconds * SAMPLE_RATE as f32) as usize];
        let sink = self.sink.lock().unwrap().clone().unwrap();
        sink(CaptureEvent::Samples(Channel::Mic, samples));
    }

    pub(super) fn feed(&self, samples: Vec<f32>) {
        let sink = self.sink.lock().unwrap().clone().unwrap();
        sink(CaptureEvent::Samples(Channel::Mic, samples));
    }

    pub(super) fn lose(&self, fault: CaptureFault) {
        let sink = self.sink.lock().unwrap().clone().unwrap();
        sink(CaptureEvent::Fault(Channel::Mic, fault));
    }

    pub(super) fn say_at(&self, amplitude: f32) {
        let sink = self.sink.lock().unwrap().clone().unwrap();
        sink(CaptureEvent::Samples(Channel::Mic, vec![amplitude; 160]));
    }

    pub(super) fn fail_with(&self, fault: CaptureFault) {
        *self.fault.lock().unwrap() = Some(fault);
    }

    pub(super) fn is_stopped(&self) -> bool {
        self.is_stopped.load(Ordering::SeqCst)
    }
}

impl CaptureBackend for FakeMic {
    fn is_available(&self) -> bool {
        true
    }

    fn start(
        &self,
        _channel: Channel,
        sink: CaptureSink,
    ) -> Result<Box<dyn Capture>, CaptureFault> {
        self.opened.fetch_add(1, Ordering::SeqCst);
        let armed = self.hook.lock().unwrap().take();
        if let Some(hook) = armed {
            hook();
        }
        if let Some(fault) = self.fault.lock().unwrap().take() {
            return Err(fault);
        }
        self.is_stopped.store(false, Ordering::SeqCst);
        *self.sink.lock().unwrap() = Some(sink);
        self.live.fetch_add(1, Ordering::SeqCst);
        Ok(Box::new(FakeCapture {
            is_stopped: Arc::clone(&self.is_stopped),
            live: Arc::clone(&self.live),
        }))
    }
}

pub(super) struct FakeSpeech {
    pub(super) on_transcribe: Mutex<Option<Hook>>,
    pub(super) readiness: Mutex<Readiness>,
    pub(super) reply: Mutex<Result<Spoken, Unheard>>,
    pub(super) partial_reply: Mutex<Option<Result<Spoken, Unheard>>>,
    pub(super) heard: Mutex<Vec<(usize, String)>>,
    pub(super) requests: Mutex<Vec<CommandRequest>>,
}

impl FakeSpeech {
    pub(super) fn saying(text: &str) -> Self {
        FakeSpeech {
            on_transcribe: Mutex::new(None),
            readiness: Mutex::new(Readiness::Ready),
            reply: Mutex::new(Ok(Spoken {
                text: text.to_string(),
                language: Some("it".to_string()),
                settled: Some("it".to_string()),
            })),
            partial_reply: Mutex::new(None),
            heard: Mutex::new(Vec::new()),
            requests: Mutex::new(Vec::new()),
        }
    }
}

impl VoiceSpeech for FakeSpeech {
    fn readiness(&self) -> Readiness {
        self.readiness.lock().unwrap().clone()
    }

    fn transcribe(&self, request: CommandRequest) -> Result<Spoken, Unheard> {
        let armed = self.on_transcribe.lock().unwrap().take();
        if let Some(hook) = armed {
            hook();
        }
        self.heard
            .lock()
            .unwrap()
            .push((request.samples.len(), request.language.clone()));
        let is_partial = request.is_partial;
        self.requests.lock().unwrap().push(request);
        let partial = self.partial_reply.lock().unwrap().clone();
        match (is_partial, partial) {
            (true, Some(reply)) => reply,
            _ => self.reply.lock().unwrap().clone(),
        }
    }
}

#[derive(Default)]
pub(super) struct FakeReply {
    pub(super) quiet_in_ms: Mutex<Option<i64>>,
    pub(super) hushes: AtomicUsize,
}

impl ReplySound for FakeReply {
    fn hush(&self) {
        self.hushes.fetch_add(1, Ordering::SeqCst);
    }

    fn ms_to_quiet(&self) -> Option<i64> {
        *self.quiet_in_ms.lock().unwrap()
    }
}

#[derive(Default)]
pub(super) struct Recorded {
    pub(super) transcripts: Mutex<Vec<(String, TranscriptPayload)>>,
    pub(super) states: Mutex<Vec<(String, MicState)>>,
    pub(super) levels: Mutex<Vec<(String, f32)>>,
    pub(super) listens: Mutex<Vec<(String, ListenStatePayload)>>,
}

impl VoiceEvents for Recorded {
    fn transcript(&self, window_label: &str, payload: &TranscriptPayload) {
        self.transcripts
            .lock()
            .unwrap()
            .push((window_label.to_string(), payload.clone()));
    }

    fn mic_state(&self, window_label: &str, state: MicState) {
        self.states
            .lock()
            .unwrap()
            .push((window_label.to_string(), state));
    }

    fn level(&self, window_label: &str, level: f32) {
        self.levels
            .lock()
            .unwrap()
            .push((window_label.to_string(), level));
    }

    fn listen_state(&self, window_label: &str, payload: &ListenStatePayload) {
        self.listens
            .lock()
            .unwrap()
            .push((window_label.to_string(), payload.clone()));
    }
}

pub(super) struct Rig {
    pub(super) captures: Arc<Captures>,
    pub(super) mic: Arc<FakeMic>,
    pub(super) speech: Arc<FakeSpeech>,
    pub(super) events: Arc<Recorded>,
    pub(super) reply: Arc<FakeReply>,
    pub(super) is_meeting: Arc<AtomicBool>,
}

pub(super) fn rig() -> Rig {
    rig_with(tick)
}

pub(super) fn rig_with(now_ms: fn() -> i64) -> Rig {
    let mic = Arc::new(FakeMic::default());
    let speech = Arc::new(FakeSpeech::saying("apri il calendario"));
    let events = Arc::new(Recorded::default());
    let reply = Arc::new(FakeReply::default());
    let is_meeting = Arc::new(AtomicBool::new(false));
    let captures = Captures::new(CapturesParams {
        backend: mic.clone(),
        speech: speech.clone(),
        events: events.clone(),
        reply: reply.clone(),
        now_ms,
        is_meeting_recording: {
            let is_meeting = Arc::clone(&is_meeting);
            Arc::new(move || is_meeting.load(Ordering::SeqCst))
        },
    });
    Rig {
        captures,
        mic,
        speech,
        events,
        reply,
        is_meeting,
    }
}

pub(super) fn begin(rig: &Rig, window_label: &str) -> Result<String, VoiceError> {
    open_hold(rig, window_label, false, Vec::new())
}

pub(super) fn begin_beside(
    rig: &Rig,
    window_label: &str,
    awaited: Vec<String>,
) -> Result<String, VoiceError> {
    open_hold(rig, window_label, false, awaited)
}

pub(super) fn begin_quiet(rig: &Rig, window_label: &str) -> Result<String, VoiceError> {
    open_hold(rig, window_label, true, Vec::new())
}

fn open_hold(
    rig: &Rig,
    window_label: &str,
    is_quiet: bool,
    awaited: Vec<String>,
) -> Result<String, VoiceError> {
    rig.captures.start(StartParams {
        window_label,
        language: "it",
        vocabulary: vec!["ledger-core".to_string()],
        words: Default::default(),
        offered: vec!["it".to_string(), "xx".to_string(), "auto".to_string()],
        settled: Some("it".to_string()),
        is_quiet,
        awaited,
    })
}

pub(super) fn states_of(rig: &Rig, window_label: &str) -> Vec<MicState> {
    rig.events
        .states
        .lock()
        .unwrap()
        .iter()
        .filter(|(label, _)| label == window_label)
        .map(|(_, state)| *state)
        .collect()
}
