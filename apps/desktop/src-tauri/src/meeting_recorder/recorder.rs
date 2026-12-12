use std::panic::{catch_unwind, AssertUnwindSafe};
use std::sync::mpsc::{sync_channel, Receiver, SyncSender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread::JoinHandle;

use super::capture::{
    gated, Capture, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel, MicGate,
    CHANNELS, SAMPLE_RATE,
};
use super::capture_move::{MoveReceipt, MoveRequest};
use super::engine::{AudioWindow, TranscriptionEngine};
use super::error::RecorderError;
use super::events::EventSink;
use super::failures::{failure_of, no_window, not_available_here, notice_of, status_of};
use super::state::{
    ChannelStatus, Channels, EngineStatus, Failure, Live, Machine, PauseCause, RecorderSnapshot,
    RecorderState, SnapshotExtras,
};
use super::transcript::{CaptureState, Segment, TranscriptStore};
use super::windower::{is_silent, Windower, WINDOW_SECONDS};
use crate::util::now_ms;

const QUEUE_DEPTH: usize = 512;
const UNSEEN_GRACE_MS: i64 = 30_000;

enum Message {
    Samples(Channel, Vec<f32>),
    Heard,
    Fault(Channel, CaptureFault),
    Gap(u64),
    Finish { is_flushing: bool },
}

pub(crate) type Clock = Arc<dyn Fn() -> i64 + Send + Sync>;

type Captures = Vec<(Channel, Box<dyn Capture>)>;

struct Worker {
    capture_id: String,
    tx: SyncSender<Message>,
    handle: JoinHandle<()>,
}

struct Run {
    captures: Captures,
    worker: Worker,
}

struct Inner {
    machine: Machine,
    run: Option<Run>,
    is_engine_failed: bool,
    unseen_since_ms: Option<i64>,
    run_base_ms: u64,
    paused_at_ms: Option<i64>,
}

struct Started {
    captures: Captures,
    live: Live,
    faults: Vec<(Channel, CaptureFault)>,
}

struct Shared {
    backend: Arc<dyn CaptureBackend>,
    engine: Arc<dyn TranscriptionEngine>,
    store: Arc<dyn TranscriptStore>,
    events: Arc<dyn EventSink>,
    window_samples: usize,
    clock: Clock,
    mic_gate: Arc<MicGate>,
    gate: Mutex<()>,
    inner: Mutex<Inner>,
}

#[derive(Clone)]
pub(crate) struct Recorder {
    shared: Arc<Shared>,
}

fn stop_all(captures: Captures) {
    for (_, capture) in captures {
        capture.stop();
    }
}

fn finish(worker: Worker, is_flushing: bool) {
    let _ = worker.tx.send(Message::Finish { is_flushing });
    let _ = worker.handle.join();
}

fn sink_for(tx: &SyncSender<Message>) -> CaptureSink {
    let tx = tx.clone();
    Arc::new(move |event| match event {
        CaptureEvent::Samples(channel, samples) => {
            let _ = tx.try_send(Message::Samples(channel, samples));
        }
        CaptureEvent::Heard(_) => {
            let _ = tx.send(Message::Heard);
        }
        CaptureEvent::Fault(channel, fault) => {
            let _ = tx.send(Message::Fault(channel, fault));
        }
    })
}

fn with_status(channels: Channels, channel: Channel, status: ChannelStatus) -> Channels {
    match channel {
        Channel::Mic => Channels {
            mic: status,
            ..channels
        },
        Channel::System => Channels {
            system: status,
            ..channels
        },
    }
}

fn engine_status(is_ready: bool, is_failed: bool) -> EngineStatus {
    if !is_ready {
        return EngineStatus::NotInstalled;
    }
    if is_failed {
        return EngineStatus::Failed;
    }
    EngineStatus::Ready
}

fn unseen_since(
    inner: &mut Inner,
    is_live: bool,
    is_window_visible: bool,
    at_ms: i64,
) -> Option<i64> {
    if !is_live || is_window_visible {
        inner.unseen_since_ms = None;
        return None;
    }
    Some(*inner.unseen_since_ms.get_or_insert(at_ms))
}

fn require_key(meeting_key: &str) -> Result<(), RecorderError> {
    if meeting_key.trim().is_empty() {
        return Err(RecorderError::Refused(
            "a meeting key is required".to_string(),
        ));
    }
    Ok(())
}

fn require_target(inner: &Inner, meeting_key: &str) -> Result<(), RecorderError> {
    if inner.machine.meeting_key() != Some(meeting_key) {
        return Err(RecorderError::Refused(
            "the recorder is working on another meeting".to_string(),
        ));
    }
    Ok(())
}

impl Shared {
    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn gate(&self) -> MutexGuard<'_, ()> {
        self.gate
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn now(&self) -> i64 {
        (self.clock)()
    }

    fn sync_mic_gate(&self, inner: &Inner) {
        self.mic_gate.set_closed(inner.machine.is_mic_paused());
    }

    fn count_of(&self, meeting_key: Option<&str>) -> usize {
        let Some(key) = meeting_key else {
            return 0;
        };
        match self.store.count(key) {
            Ok(count) => count,
            Err(error) => {
                log::warn!("[meeting_recorder] segment_count_unreadable reason={error:?}");
                0
            }
        }
    }

    fn snapshot(&self) -> RecorderSnapshot {
        let key = self.lock().machine.meeting_key().map(str::to_string);
        let counted = self.count_of(key.as_deref());
        let inner = self.lock();
        let is_same_meeting = inner.machine.meeting_key() == key.as_deref();
        let segment_count = counted * usize::from(is_same_meeting);
        inner.machine.snapshot(
            self.now(),
            SnapshotExtras {
                engine: engine_status(self.engine.is_ready(), inner.is_engine_failed),
                segment_count,
                is_capture_available: self.backend.is_available(),
            },
        )
    }

    fn mark(&self, capture_id: &str, state: CaptureState) {
        if let Err(error) = self.store.mark(capture_id, state, self.now()) {
            log::warn!(
                "[meeting_recorder] capture_state_unsaved state={} reason={error:?}",
                state.as_str()
            );
        }
    }

    fn record_language(&self, capture_id: &str) {
        let Some(language) = self.engine.take_language() else {
            return;
        };
        if let Err(error) = self.store.set_language(capture_id, &language, self.now()) {
            log::warn!("[meeting_recorder] language_unsaved reason={error:?}");
        }
    }

    fn abandon(&self, capture_id: &str) {
        if let Err(error) = self.store.abandon(capture_id) {
            log::warn!("[meeting_recorder] empty_capture_kept reason={error:?}");
        }
    }

    fn publish(&self) {
        self.events.publish(&self.snapshot());
    }

    fn gap_since_first(&self, meeting_key: &str, at_ms: i64) -> u64 {
        match self.store.first_started_at(meeting_key) {
            Ok(Some(first)) => u64::try_from(at_ms.saturating_sub(first)).unwrap_or(0),
            Ok(None) => 0,
            Err(error) => {
                log::warn!("[meeting_recorder] first_capture_unreadable reason={error:?}");
                0
            }
        }
    }

    fn base_of(&self, meeting_key: &str, at_ms: i64) -> u64 {
        let (is_retry, carried, run_base) = {
            let mut inner = self.lock();
            let is_retry = inner.machine.is_retry(meeting_key);
            if !is_retry {
                inner.run_base_ms = 0;
            }
            (
                is_retry,
                inner.machine.carried_elapsed_ms(meeting_key),
                inner.run_base_ms,
            )
        };
        if is_retry {
            return run_base + carried;
        }
        let gap = self.gap_since_first(meeting_key, at_ms);
        self.lock().run_base_ms = gap;
        gap
    }

    fn start_channels(&self, tx: &SyncSender<Message>) -> Started {
        let sink = gated(sink_for(tx), Arc::clone(&self.mic_gate));
        let mut channels = Channels::OFF;
        let mut captures: Captures = Vec::new();
        let mut faults = Vec::new();
        for channel in CHANNELS {
            match self.backend.start(channel, Arc::clone(&sink)) {
                Ok(capture) => {
                    captures.push((channel, capture));
                    channels = with_status(channels, channel, ChannelStatus::Capturing);
                }
                Err(fault) => {
                    channels = with_status(channels, channel, status_of(&fault));
                    faults.push((channel, fault));
                }
            }
        }
        let notice = match (captures.is_empty(), faults.first()) {
            (false, Some((channel, fault))) => Some(notice_of(*channel, fault)),
            _ => None,
        };
        Started {
            captures,
            live: Live { channels, notice },
            faults,
        }
    }

    fn fail_with(&self, meeting_key: &str, failure: Failure) {
        let (captures, capture_id) = {
            let mut inner = self.lock();
            let capture_id = inner.run.as_ref().map(|run| run.worker.capture_id.clone());
            let captures = inner
                .run
                .as_mut()
                .map(|run| std::mem::take(&mut run.captures))
                .unwrap_or_default();
            inner.machine.fail_for(meeting_key, failure, self.now());
            (captures, capture_id)
        };
        stop_all(captures);
        if let Some(capture_id) = capture_id {
            self.mark(&capture_id, CaptureState::Failed);
        }
        self.publish();
    }

    fn close_run(&self, is_flushing: bool) {
        let run = self.lock().run.take();
        if let Some(run) = run {
            stop_all(run.captures);
            finish(run.worker, is_flushing);
        }
    }

    fn transcribe(&self, capture_id: &str, base_ms: u64, window: AudioWindow) {
        if is_silent(&window.samples) {
            return;
        }
        let channel = window.channel;
        let start_ms = base_ms + window.start_ms;
        let outcome = catch_unwind(AssertUnwindSafe(|| self.engine.transcribe(&window)));
        let mut is_failed = !matches!(outcome, Ok(Ok(_)));
        if let Ok(Ok(utterances)) = outcome {
            let segments: Vec<Segment> = utterances
                .into_iter()
                .filter(|utterance| !utterance.text.trim().is_empty())
                .map(|utterance| Segment {
                    channel,
                    start_ms: start_ms + utterance.start_ms,
                    end_ms: start_ms + utterance.end_ms,
                    text: utterance.text.trim().to_string(),
                })
                .collect();
            if !segments.is_empty() {
                if let Err(error) = self.store.append(capture_id, segments) {
                    log::warn!("[meeting_recorder] segments_unsaved reason={error:?}");
                    is_failed = true;
                }
            }
        }
        {
            let mut inner = self.lock();
            inner.is_engine_failed = is_failed;
            inner.machine.note_change();
        }
        self.publish();
    }

    fn on_heard(&self) {
        let is_new = self.lock().machine.note_call_heard();
        if is_new {
            self.publish();
        }
    }

    fn on_fault(&self, capture_id: &str, channel: Channel, fault: CaptureFault) {
        let notice = notice_of(channel, &fault);
        let (stopped, is_failed) = {
            let mut inner = self.lock();
            if inner.machine.state() != RecorderState::Recording {
                return;
            }
            let stopped = inner.run.as_mut().and_then(|run| {
                let position = run.captures.iter().position(|(own, _)| *own == channel)?;
                Some(run.captures.swap_remove(position))
            });
            let is_any_left =
                inner
                    .machine
                    .lose_channel(channel, status_of(&fault), notice.clone());
            if !is_any_left {
                inner.machine.fail(notice, self.now());
            }
            (stopped, !is_any_left)
        };
        if let Some((_, capture)) = stopped {
            capture.stop();
        }
        if is_failed {
            self.mark(capture_id, CaptureState::Failed);
        }
        self.publish();
    }

    fn work(self: Arc<Self>, capture_id: String, base_ms: u64, rx: Receiver<Message>) {
        let mut windower = Windower::new(self.window_samples);
        while let Ok(message) = rx.recv() {
            match message {
                Message::Samples(channel, samples) => {
                    for window in windower.push(channel, samples) {
                        self.transcribe(&capture_id, base_ms, window);
                    }
                }
                Message::Gap(gap_ms) => {
                    for window in windower.skip(gap_ms) {
                        self.transcribe(&capture_id, base_ms, window);
                    }
                }
                Message::Heard => self.on_heard(),
                Message::Fault(channel, fault) => self.on_fault(&capture_id, channel, fault),
                Message::Finish { is_flushing } => {
                    if is_flushing {
                        for window in windower.flush() {
                            self.transcribe(&capture_id, base_ms, window);
                        }
                    }
                    break;
                }
            }
        }
    }

    fn spawn_worker(self: &Arc<Self>, capture_id: &str, base_ms: u64) -> Worker {
        let (tx, rx) = sync_channel(QUEUE_DEPTH);
        let shared = Arc::clone(self);
        let id = capture_id.to_string();
        let handle = std::thread::spawn(move || shared.work(id, base_ms, rx));
        Worker {
            capture_id: capture_id.to_string(),
            tx,
            handle,
        }
    }
}

impl Recorder {
    pub(crate) fn new(
        backend: Arc<dyn CaptureBackend>,
        engine: Arc<dyn TranscriptionEngine>,
        store: Arc<dyn TranscriptStore>,
        events: Arc<dyn EventSink>,
    ) -> Self {
        Recorder::with_window(
            backend,
            engine,
            store,
            events,
            WINDOW_SECONDS * SAMPLE_RATE as usize,
        )
    }

    pub(crate) fn with_window(
        backend: Arc<dyn CaptureBackend>,
        engine: Arc<dyn TranscriptionEngine>,
        store: Arc<dyn TranscriptStore>,
        events: Arc<dyn EventSink>,
        window_samples: usize,
    ) -> Self {
        Recorder::with_clock(
            backend,
            engine,
            store,
            events,
            window_samples,
            Arc::new(now_ms),
        )
    }

    pub(crate) fn with_clock(
        backend: Arc<dyn CaptureBackend>,
        engine: Arc<dyn TranscriptionEngine>,
        store: Arc<dyn TranscriptStore>,
        events: Arc<dyn EventSink>,
        window_samples: usize,
        clock: Clock,
    ) -> Self {
        Recorder {
            shared: Arc::new(Shared {
                backend,
                engine,
                store,
                events,
                window_samples,
                clock,
                mic_gate: Arc::new(MicGate::default()),
                gate: Mutex::new(()),
                inner: Mutex::new(Inner {
                    machine: Machine::new(),
                    run: None,
                    is_engine_failed: false,
                    unseen_since_ms: None,
                    run_base_ms: 0,
                    paused_at_ms: None,
                }),
            }),
        }
    }

    pub(crate) fn state(&self) -> RecorderSnapshot {
        self.shared.snapshot()
    }

    pub(crate) fn segments(&self, meeting_key: &str) -> Result<Vec<Segment>, RecorderError> {
        Ok(self.shared.store.segments(meeting_key)?)
    }

    pub(crate) fn start(
        &self,
        meeting_key: &str,
        has_consent: bool,
    ) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        let _gate = shared.gate();
        require_key(meeting_key)?;
        self.end_lapsed_leave(meeting_key)?;
        {
            let inner = shared.lock();
            let state = inner.machine.state();
            let is_other_meeting = state == RecorderState::Consenting
                && inner.machine.meeting_key() != Some(meeting_key);
            if is_other_meeting {
                return Err(RecorderError::Refused(
                    "the recorder is working on another meeting".to_string(),
                ));
            }
            inner.machine.can_start()?;
        }
        if !shared.backend.is_available() {
            shared.fail_with(meeting_key, not_available_here());
            return Ok(shared.snapshot());
        }
        if !shared.engine.is_ready() {
            return Err(RecorderError::EngineNotReady);
        }
        if !has_consent {
            return self.ask_consent(meeting_key);
        }
        self.begin(meeting_key)
    }

    fn end_lapsed_leave(&self, meeting_key: &str) -> Result<(), RecorderError> {
        let shared = &self.shared;
        let lapsed = {
            let inner = shared.lock();
            let is_lapsed = inner.machine.is_lapsed_leave(shared.now());
            inner
                .machine
                .meeting_key()
                .filter(|held| is_lapsed && *held != meeting_key)
                .map(str::to_string)
        };
        if let Some(held) = lapsed {
            self.stop_gated(&held)?;
        }
        Ok(())
    }

    fn ask_consent(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        {
            let mut inner = shared.lock();
            let is_waiting = inner.machine.state() == RecorderState::Consenting;
            if !is_waiting {
                inner.machine.begin_consent(meeting_key)?;
            }
        }
        shared.publish();
        Ok(shared.snapshot())
    }

    fn begin(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        shared.close_run(true);
        let opened_at = shared.now();
        let base_ms = shared.base_of(meeting_key, opened_at);
        let capture_id = shared.store.open(meeting_key, opened_at)?;
        shared.engine.take_language();
        let worker = shared.spawn_worker(&capture_id, base_ms);
        shared.mic_gate.set_closed(false);
        let started = shared.start_channels(&worker.tx);
        if started.captures.is_empty() {
            finish(worker, false);
            shared.abandon(&capture_id);
            shared.fail_with(meeting_key, failure_of(&started.faults));
            return Ok(shared.snapshot());
        }
        let result = {
            let mut inner = shared.lock();
            let result = inner.machine.start(meeting_key, started.live, shared.now());
            if result.is_ok() {
                inner.is_engine_failed = false;
                inner.unseen_since_ms = None;
            }
            result
        };
        match result {
            Ok(()) => {
                shared.lock().run = Some(Run {
                    captures: started.captures,
                    worker,
                });
                shared.publish();
                Ok(shared.snapshot())
            }
            Err(error) => {
                stop_all(started.captures);
                finish(worker, false);
                shared.abandon(&capture_id);
                Err(error)
            }
        }
    }

    pub(crate) fn pause(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        self.pause_by(meeting_key, None)
    }

    pub(crate) fn set_mic(
        &self,
        meeting_key: &str,
        is_paused: bool,
    ) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        let is_changed = {
            let mut inner = shared.lock();
            require_target(&inner, meeting_key)?;
            let is_changed = inner.machine.set_mic_paused(is_paused)?;
            shared.sync_mic_gate(&inner);
            is_changed
        };
        if is_changed {
            shared.publish();
        }
        Ok(shared.snapshot())
    }

    pub(crate) fn leave(
        &self,
        meeting_key: &str,
        can_end: bool,
    ) -> Result<RecorderSnapshot, RecorderError> {
        self.pause_by(meeting_key, Some(can_end))
    }

    fn pause_by(
        &self,
        meeting_key: &str,
        left: Option<bool>,
    ) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        let _gate = shared.gate();
        let (captures, capture_id) = {
            let mut inner = shared.lock();
            require_target(&inner, meeting_key)?;
            let at_ms = shared.now();
            match left {
                Some(can_end) => inner.machine.leave(can_end, at_ms)?,
                None => inner.machine.pause(at_ms)?,
            }
            inner.paused_at_ms = Some(at_ms);
            let capture_id = inner.run.as_ref().map(|run| run.worker.capture_id.clone());
            let captures = inner
                .run
                .as_mut()
                .map(|run| std::mem::take(&mut run.captures))
                .unwrap_or_default();
            (captures, capture_id)
        };
        stop_all(captures);
        if let Some(capture_id) = capture_id {
            shared.mark(&capture_id, CaptureState::Paused);
        }
        shared.publish();
        Ok(shared.snapshot())
    }

    pub(crate) fn resume(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        self.resume_if(meeting_key, false)
    }

    pub(crate) fn rejoin(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        self.resume_if(meeting_key, true)
    }

    pub(crate) fn keep_going(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        let _gate = shared.gate();
        let (state, cause) = {
            let inner = shared.lock();
            require_target(&inner, meeting_key)?;
            (inner.machine.state(), inner.machine.pause_cause())
        };
        if state == RecorderState::Paused {
            if cause != Some(PauseCause::Left) {
                return Err(RecorderError::Refused(
                    "the transcript was paused by the owner".to_string(),
                ));
            }
            return self.resume_gated(meeting_key, false);
        }
        shared.lock().machine.keep_going(shared.now())?;
        shared.publish();
        Ok(shared.snapshot())
    }

    fn resume_if(
        &self,
        meeting_key: &str,
        is_only_after_leaving: bool,
    ) -> Result<RecorderSnapshot, RecorderError> {
        let _gate = self.shared.gate();
        self.resume_gated(meeting_key, is_only_after_leaving)
    }

    fn resume_gated(
        &self,
        meeting_key: &str,
        is_only_after_leaving: bool,
    ) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        let (tx, paused_at_ms) = {
            let inner = shared.lock();
            require_target(&inner, meeting_key)?;
            if inner.machine.state() != RecorderState::Paused {
                return Err(RecorderError::Refused(
                    "the recorder is not paused".to_string(),
                ));
            }
            if is_only_after_leaving && inner.machine.pause_cause() != Some(PauseCause::Left) {
                return Err(RecorderError::Refused(
                    "the transcript was paused by the owner".to_string(),
                ));
            }
            if is_only_after_leaving && !inner.machine.can_rejoin(shared.now()) {
                return Err(RecorderError::Refused(
                    "the call was left too long ago to rejoin".to_string(),
                ));
            }
            (
                inner
                    .run
                    .as_ref()
                    .map(|run| (run.worker.capture_id.clone(), run.worker.tx.clone())),
                inner.paused_at_ms,
            )
        };
        let Some((capture_id, tx)) = tx else {
            return Err(RecorderError::Failed(
                "the paused recording has no worker".to_string(),
            ));
        };
        if let Some(paused_at_ms) = paused_at_ms {
            let resumed_at_ms = shared.now();
            let gap_ms = u64::try_from(resumed_at_ms.saturating_sub(paused_at_ms)).unwrap_or(0);
            let _ = tx.send(Message::Gap(gap_ms));
            shared.lock().paused_at_ms = Some(resumed_at_ms);
        }
        let started = shared.start_channels(&tx);
        if started.captures.is_empty() {
            shared.fail_with(meeting_key, failure_of(&started.faults));
            return Ok(shared.snapshot());
        }
        let result = {
            let mut inner = shared.lock();
            let was_left = inner.machine.pause_cause() == Some(PauseCause::Left);
            let at_ms = shared.now();
            let result = inner.machine.resume(started.live, at_ms);
            if result.is_ok() && was_left && !is_only_after_leaving {
                inner.machine.hold(at_ms);
            }
            result
        };
        match result {
            Ok(()) => {
                if let Some(run) = shared.lock().run.as_mut() {
                    run.captures = started.captures;
                }
                shared.mark(&capture_id, CaptureState::Recording);
                shared.publish();
                Ok(shared.snapshot())
            }
            Err(error) => {
                stop_all(started.captures);
                Err(error)
            }
        }
    }

    pub(crate) fn stop(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        let _gate = self.shared.gate();
        self.stop_gated(meeting_key)
    }

    fn stop_gated(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        let (run, was_live) = {
            let mut inner = shared.lock();
            if inner.machine.state() == RecorderState::Idle {
                drop(inner);
                return Ok(shared.snapshot());
            }
            require_target(&inner, meeting_key)?;
            let was_live = matches!(
                inner.machine.state(),
                RecorderState::Recording | RecorderState::Paused
            );
            inner.machine.begin_stop(shared.now())?;
            (inner.run.take(), was_live)
        };
        shared.publish();
        let capture_id = run.as_ref().map(|run| run.worker.capture_id.clone());
        if let (Some(capture_id), true) = (&capture_id, was_live) {
            shared.mark(capture_id, CaptureState::Stopping);
        }
        if let Some(run) = run {
            stop_all(run.captures);
            finish(run.worker, true);
        }
        if was_live {
            if let Some(capture_id) = &capture_id {
                shared.record_language(capture_id);
                shared.mark(capture_id, CaptureState::Stopped);
            }
            shared.lock().machine.finish_stop()?;
            shared.publish();
            if let Some(capture_id) = &capture_id {
                shared.engine.call_ended(capture_id);
            }
        }
        Ok(shared.snapshot())
    }

    fn require_idle_for(&self, meeting_ids: [&str; 2]) -> Result<(), RecorderError> {
        let inner = self.shared.lock();
        let held = inner.machine.meeting_key();
        let is_busy = inner.machine.state() != RecorderState::Idle
            && held.is_some_and(|key| meeting_ids.contains(&key));
        if is_busy {
            return Err(RecorderError::Refused("capture_live".to_string()));
        }
        Ok(())
    }

    pub(crate) fn move_captures(
        &self,
        request: &MoveRequest,
    ) -> Result<MoveReceipt, RecorderError> {
        let _gate = self.shared.gate();
        self.require_idle_for([&request.from_meeting_id, &request.to_meeting_id])?;
        Ok(self.shared.store.move_captures(request)?)
    }

    pub(crate) fn undo_move(&self, receipt: &MoveReceipt) -> Result<(), RecorderError> {
        let _gate = self.shared.gate();
        self.require_idle_for([&receipt.from_meeting_id, &receipt.to_meeting_id])?;
        Ok(self.shared.store.undo_move(receipt)?)
    }

    pub(crate) fn shutdown(&self) {
        let shared = &self.shared;
        let (run, is_live) = {
            let mut inner = shared.lock();
            let is_live = matches!(
                inner.machine.state(),
                RecorderState::Recording | RecorderState::Paused
            );
            if is_live && inner.machine.begin_stop(shared.now()).is_ok() {
                let _ = inner.machine.finish_stop();
            }
            (inner.run.take(), is_live)
        };
        if let Some(run) = run {
            let capture_id = run.worker.capture_id.clone();
            stop_all(run.captures);
            finish(run.worker, false);
            if is_live {
                shared.mark(&capture_id, CaptureState::Stopped);
            }
        }
    }

    pub(crate) fn watch(&self, is_window_visible: bool, at_ms: i64) {
        let shared = &self.shared;
        let is_expired = {
            let mut inner = shared.lock();
            let is_live = matches!(
                inner.machine.state(),
                RecorderState::Recording | RecorderState::Paused
            );
            unseen_since(&mut inner, is_live, is_window_visible, at_ms)
                .is_some_and(|since| at_ms - since >= UNSEEN_GRACE_MS)
        };
        if is_expired {
            let meeting_key = shared
                .lock()
                .machine
                .meeting_key()
                .unwrap_or_default()
                .to_string();
            shared.fail_with(&meeting_key, no_window());
        }
    }
}

#[cfg(test)]
mod tests;
