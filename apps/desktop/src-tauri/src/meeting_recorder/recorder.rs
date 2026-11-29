use std::panic::{catch_unwind, AssertUnwindSafe};
use std::sync::mpsc::{sync_channel, Receiver, SyncSender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread::JoinHandle;

use super::capture::{
    Capture, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel, CHANNELS,
    SAMPLE_RATE,
};
use super::engine::{AudioWindow, TranscriptionEngine};
use super::error::RecorderError;
use super::events::EventSink;
use super::failures::{failure_of, no_window, not_available_here, notice_of, status_of};
use super::state::{
    ChannelStatus, Channels, EngineStatus, Failure, Live, Machine, RecorderSnapshot, RecorderState,
    SnapshotExtras,
};
use super::transcript::{Segment, TranscriptStore};
use super::windower::{is_silent, Windower, WINDOW_SECONDS};
use crate::util::now_ms;

const QUEUE_DEPTH: usize = 512;
const UNSEEN_GRACE_MS: i64 = 30_000;

enum Message {
    Samples(Channel, Vec<f32>),
    Heard,
    Fault(Channel, CaptureFault),
    Finish { is_flushing: bool },
}

type Captures = Vec<(Channel, Box<dyn Capture>)>;

struct Worker {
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

    fn snapshot_in(&self, inner: &Inner) -> RecorderSnapshot {
        let segment_count = inner
            .machine
            .meeting_key()
            .map_or(0, |key| self.store.count(key));
        inner.machine.snapshot(
            now_ms(),
            SnapshotExtras {
                engine: engine_status(self.engine.is_ready(), inner.is_engine_failed),
                segment_count,
                is_capture_available: self.backend.is_available(),
            },
        )
    }

    fn snapshot(&self) -> RecorderSnapshot {
        let inner = self.lock();
        self.snapshot_in(&inner)
    }

    fn publish(&self) {
        self.events.publish(&self.snapshot());
    }

    fn start_channels(&self, tx: &SyncSender<Message>) -> Started {
        let sink = sink_for(tx);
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
        let captures = {
            let mut inner = self.lock();
            let captures = inner
                .run
                .as_mut()
                .map(|run| std::mem::take(&mut run.captures))
                .unwrap_or_default();
            inner.machine.fail_for(meeting_key, failure, now_ms());
            captures
        };
        stop_all(captures);
        self.publish();
    }

    fn close_run(&self, is_flushing: bool) {
        let run = self.lock().run.take();
        if let Some(run) = run {
            stop_all(run.captures);
            finish(run.worker, is_flushing);
        }
    }

    fn transcribe(&self, meeting_key: &str, base_ms: u64, window: AudioWindow) {
        if is_silent(&window.samples) {
            return;
        }
        let channel = window.channel;
        let start_ms = base_ms + window.start_ms;
        let outcome = catch_unwind(AssertUnwindSafe(|| self.engine.transcribe(&window)));
        let is_failed = !matches!(outcome, Ok(Ok(_)));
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
            self.store.append(meeting_key, segments);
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

    fn on_fault(&self, channel: Channel, fault: CaptureFault) {
        let notice = notice_of(channel, &fault);
        let stopped = {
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
                inner.machine.fail(notice, now_ms());
            }
            stopped
        };
        if let Some((_, capture)) = stopped {
            capture.stop();
        }
        self.publish();
    }

    fn work(self: Arc<Self>, meeting_key: String, base_ms: u64, rx: Receiver<Message>) {
        let mut windower = Windower::new(self.window_samples);
        while let Ok(message) = rx.recv() {
            match message {
                Message::Samples(channel, samples) => {
                    for window in windower.push(channel, samples) {
                        self.transcribe(&meeting_key, base_ms, window);
                    }
                }
                Message::Heard => self.on_heard(),
                Message::Fault(channel, fault) => self.on_fault(channel, fault),
                Message::Finish { is_flushing } => {
                    if is_flushing {
                        for window in windower.flush() {
                            self.transcribe(&meeting_key, base_ms, window);
                        }
                    }
                    break;
                }
            }
        }
    }

    fn spawn_worker(self: &Arc<Self>, meeting_key: &str, base_ms: u64) -> Worker {
        let (tx, rx) = sync_channel(QUEUE_DEPTH);
        let shared = Arc::clone(self);
        let key = meeting_key.to_string();
        let handle = std::thread::spawn(move || shared.work(key, base_ms, rx));
        Worker { tx, handle }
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
        Recorder {
            shared: Arc::new(Shared {
                backend,
                engine,
                store,
                events,
                window_samples,
                gate: Mutex::new(()),
                inner: Mutex::new(Inner {
                    machine: Machine::new(),
                    run: None,
                    is_engine_failed: false,
                    unseen_since_ms: None,
                }),
            }),
        }
    }

    pub(crate) fn state(&self) -> RecorderSnapshot {
        self.shared.snapshot()
    }

    pub(crate) fn segments(&self, meeting_key: &str) -> Vec<Segment> {
        self.shared.store.segments(meeting_key)
    }

    pub(crate) fn start(
        &self,
        meeting_key: &str,
        has_consent: bool,
    ) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        let _gate = shared.gate();
        require_key(meeting_key)?;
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
        let base_ms = shared.lock().machine.carried_elapsed_ms(meeting_key);
        let worker = shared.spawn_worker(meeting_key, base_ms);
        let started = shared.start_channels(&worker.tx);
        if started.captures.is_empty() {
            finish(worker, false);
            shared.fail_with(meeting_key, failure_of(&started.faults));
            return Ok(shared.snapshot());
        }
        let result = {
            let mut inner = shared.lock();
            let result = inner.machine.start(meeting_key, started.live, now_ms());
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
                Err(error)
            }
        }
    }

    pub(crate) fn pause(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        let _gate = shared.gate();
        let captures = {
            let mut inner = shared.lock();
            require_target(&inner, meeting_key)?;
            inner.machine.pause(now_ms())?;
            inner
                .run
                .as_mut()
                .map(|run| std::mem::take(&mut run.captures))
                .unwrap_or_default()
        };
        stop_all(captures);
        shared.publish();
        Ok(shared.snapshot())
    }

    pub(crate) fn resume(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        let _gate = shared.gate();
        let tx = {
            let inner = shared.lock();
            require_target(&inner, meeting_key)?;
            if inner.machine.state() != RecorderState::Paused {
                return Err(RecorderError::Refused(
                    "the recorder is not paused".to_string(),
                ));
            }
            inner.run.as_ref().map(|run| run.worker.tx.clone())
        };
        let Some(tx) = tx else {
            return Err(RecorderError::Failed(
                "the paused recording has no worker".to_string(),
            ));
        };
        let started = shared.start_channels(&tx);
        if started.captures.is_empty() {
            shared.fail_with(meeting_key, failure_of(&started.faults));
            return Ok(shared.snapshot());
        }
        let result = shared.lock().machine.resume(started.live, now_ms());
        match result {
            Ok(()) => {
                if let Some(run) = shared.lock().run.as_mut() {
                    run.captures = started.captures;
                }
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
        let shared = &self.shared;
        let _gate = shared.gate();
        let (run, was_live) = {
            let mut inner = shared.lock();
            if inner.machine.state() == RecorderState::Idle {
                return Ok(shared.snapshot_in(&inner));
            }
            require_target(&inner, meeting_key)?;
            let was_live = matches!(
                inner.machine.state(),
                RecorderState::Recording | RecorderState::Paused
            );
            inner.machine.begin_stop(now_ms())?;
            (inner.run.take(), was_live)
        };
        shared.publish();
        if let Some(run) = run {
            stop_all(run.captures);
            finish(run.worker, true);
        }
        if was_live {
            shared.lock().machine.finish_stop()?;
            shared.publish();
            shared.engine.call_ended(meeting_key);
        }
        Ok(shared.snapshot())
    }

    pub(crate) fn discard(&self, meeting_key: &str) -> Result<RecorderSnapshot, RecorderError> {
        let shared = &self.shared;
        let _gate = shared.gate();
        require_key(meeting_key)?;
        {
            let inner = shared.lock();
            let is_working = inner.machine.state() != RecorderState::Idle
                && inner.machine.meeting_key() == Some(meeting_key);
            if is_working {
                return Err(RecorderError::Refused(
                    "stop the recording before deleting its text".to_string(),
                ));
            }
        }
        shared.store.discard(meeting_key);
        shared.publish();
        Ok(shared.snapshot())
    }

    pub(crate) fn shutdown(&self) {
        let shared = &self.shared;
        let run = {
            let mut inner = shared.lock();
            let is_live = matches!(
                inner.machine.state(),
                RecorderState::Recording | RecorderState::Paused
            );
            if is_live && inner.machine.begin_stop(now_ms()).is_ok() {
                let _ = inner.machine.finish_stop();
            }
            inner.run.take()
        };
        if let Some(run) = run {
            stop_all(run.captures);
            finish(run.worker, false);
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
