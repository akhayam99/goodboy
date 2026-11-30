use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::sync::Arc;
use std::thread::JoinHandle;
use std::time::Duration;

use super::capture::{Capture, CaptureEvent, CaptureFault, CaptureSink, Channel, SAMPLE_RATE};
use super::tap_watch::{Look, TapWatch, Verdict};

const TICK: Duration = Duration::from_secs(1);
const SETTLE: Duration = Duration::from_millis(400);
const RETRY_DELAYS: [Duration; 2] = [Duration::from_millis(250), Duration::from_secs(1)];
const MAX_GAP_MS: i64 = 120_000;
const SUSPEND_JUMP_MS: i64 = 5_000;
const GAP_CHUNK_SAMPLES: usize = SAMPLE_RATE as usize * 10;
const SAMPLES_PER_MS: i64 = SAMPLE_RATE as i64 / 1_000;

pub(crate) trait Clock: Send + Sync {
    fn now_ms(&self) -> i64;

    fn sleep(&self, duration: Duration);
}

#[cfg(target_os = "macos")]
pub(crate) struct SystemClock;

#[cfg(target_os = "macos")]
impl Clock for SystemClock {
    fn now_ms(&self) -> i64 {
        crate::util::now_ms()
    }

    fn sleep(&self, duration: Duration) {
        std::thread::sleep(duration);
    }
}

pub(crate) trait LiveStream: Send {}

pub(crate) trait Source: Send + Sync {
    fn open(&self, feed: Feed) -> Result<Box<dyn LiveStream>, CaptureFault>;

    fn is_output_running(&self) -> bool {
        false
    }

    fn is_stale(&self) -> bool {
        false
    }

    fn play_probe(&self) {}
}

#[derive(Clone)]
pub(crate) struct Feed {
    channel: Channel,
    sink: CaptureSink,
    has_signal: Arc<AtomicBool>,
}

impl Feed {
    fn new(channel: Channel, sink: CaptureSink) -> Self {
        Feed {
            channel,
            sink,
            has_signal: Arc::new(AtomicBool::new(false)),
        }
    }

    pub(crate) fn push(&self, samples: Vec<f32>) {
        if samples.is_empty() {
            return;
        }
        if samples.iter().any(|sample| *sample != 0.0) {
            self.has_signal.store(true, Ordering::Relaxed);
        }
        (self.sink)(CaptureEvent::Samples(self.channel, samples));
    }

    fn take_signal(&self) -> bool {
        self.has_signal.swap(false, Ordering::Relaxed)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Command {
    RouteChanged,
    Stop,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Flow {
    Continue,
    Stop,
}

#[derive(Clone)]
pub(crate) struct Handle {
    tx: Sender<Command>,
}

impl Handle {
    pub(crate) fn send(&self, command: Command) {
        let _ = self.tx.send(command);
    }
}

pub(crate) struct Params {
    pub channel: Channel,
    pub source: Arc<dyn Source>,
    pub sink: CaptureSink,
    pub clock: Arc<dyn Clock>,
    pub is_watching_tap: bool,
}

struct Core {
    channel: Channel,
    source: Arc<dyn Source>,
    sink: CaptureSink,
    clock: Arc<dyn Clock>,
    feed: Feed,
    watch: Option<TapWatch>,
    stream: Option<Box<dyn LiveStream>>,
    gap_since_ms: Option<i64>,
    last_tick_ms: i64,
    is_heard_sent: bool,
}

impl Core {
    fn new(params: Params) -> Self {
        let feed = Feed::new(params.channel, Arc::clone(&params.sink));
        let now_ms = params.clock.now_ms();
        Core {
            channel: params.channel,
            source: params.source,
            sink: params.sink,
            clock: params.clock,
            feed,
            watch: params.is_watching_tap.then(TapWatch::new),
            stream: None,
            gap_since_ms: None,
            last_tick_ms: now_ms,
            is_heard_sent: false,
        }
    }

    fn fill_gap(&mut self) {
        let Some(since) = self.gap_since_ms.take() else {
            return;
        };
        let gap_ms = (self.clock.now_ms() - since).clamp(0, MAX_GAP_MS);
        let mut left = (gap_ms * SAMPLES_PER_MS) as usize;
        while left > 0 {
            let count = left.min(GAP_CHUNK_SAMPLES);
            (self.sink)(CaptureEvent::Samples(self.channel, vec![0.0; count]));
            left -= count;
        }
    }

    fn open_stream(&mut self) -> Result<(), CaptureFault> {
        let stream = self.source.open(self.feed.clone())?;
        self.stream = Some(stream);
        self.fill_gap();
        if let Some(watch) = self.watch.as_mut() {
            watch.forget_zeros();
        }
        Ok(())
    }

    fn drop_stream(&mut self) {
        if self.stream.take().is_some() && self.gap_since_ms.is_none() {
            self.gap_since_ms = Some(self.clock.now_ms());
        }
    }

    fn fail(&mut self, fault: CaptureFault) -> Flow {
        self.stream = None;
        (self.sink)(CaptureEvent::Fault(self.channel, fault));
        Flow::Stop
    }

    fn rebuild(&mut self) -> Flow {
        self.drop_stream();
        if self.gap_since_ms.is_none() {
            self.gap_since_ms = Some(self.clock.now_ms());
        }
        let mut last_fault = CaptureFault::NotAvailable;
        for attempt in 0..=RETRY_DELAYS.len() {
            match self.open_stream() {
                Ok(()) => return Flow::Continue,
                Err(fault) => last_fault = fault,
            }
            if let Some(delay) = RETRY_DELAYS.get(attempt) {
                self.clock.sleep(*delay);
            }
        }
        let fault = match last_fault {
            CaptureFault::Denied => CaptureFault::Denied,
            CaptureFault::Failed(message) | CaptureFault::DeviceLost(message) => {
                CaptureFault::DeviceLost(message)
            }
            CaptureFault::NotAvailable => {
                CaptureFault::DeviceLost("the audio device did not come back".to_string())
            }
        };
        self.fail(fault)
    }

    fn handle(&mut self, command: Command) -> Flow {
        match command {
            Command::RouteChanged => self.rebuild(),
            Command::Stop => {
                self.stream = None;
                Flow::Stop
            }
        }
    }

    fn tick(&mut self) -> Flow {
        let now_ms = self.clock.now_ms();
        let previous_tick_ms = std::mem::replace(&mut self.last_tick_ms, now_ms);
        if self.stream.is_none() {
            return Flow::Continue;
        }
        if now_ms - previous_tick_ms >= SUSPEND_JUMP_MS {
            self.gap_since_ms.get_or_insert(previous_tick_ms);
            return self.rebuild();
        }
        if self.source.is_stale() {
            self.gap_since_ms.get_or_insert(now_ms);
            self.clock.sleep(SETTLE);
            return self.rebuild();
        }
        let has_signal = self.feed.take_signal();
        let is_output_running = self.source.is_output_running();
        let Some(watch) = self.watch.as_mut() else {
            return Flow::Continue;
        };
        let verdict = watch.look(Look {
            now_ms,
            is_output_running,
            has_signal,
        });
        match verdict {
            Verdict::Waiting => Flow::Continue,
            Verdict::Heard => {
                if !self.is_heard_sent {
                    self.is_heard_sent = true;
                    (self.sink)(CaptureEvent::Heard(self.channel));
                }
                Flow::Continue
            }
            Verdict::Probe => {
                if self.rebuild() == Flow::Stop {
                    return Flow::Stop;
                }
                self.source.play_probe();
                Flow::Continue
            }
            Verdict::Denied => self.fail(CaptureFault::Denied),
        }
    }

    fn run(mut self, rx: Receiver<Command>) {
        loop {
            let flow = match rx.recv_timeout(TICK) {
                Ok(Command::RouteChanged) => self.settle_then_handle(&rx),
                Ok(command) => self.handle(command),
                Err(RecvTimeoutError::Timeout) => self.tick(),
                Err(RecvTimeoutError::Disconnected) => self.handle(Command::Stop),
            };
            if flow == Flow::Stop {
                break;
            }
        }
    }

    fn settle_then_handle(&mut self, rx: &Receiver<Command>) -> Flow {
        let now_ms = self.clock.now_ms();
        self.gap_since_ms.get_or_insert(now_ms);
        self.clock.sleep(SETTLE);
        let mut others = Vec::new();
        while let Ok(next) = rx.try_recv() {
            if next != Command::RouteChanged {
                others.push(next);
            }
        }
        let mut flow = self.handle(Command::RouteChanged);
        for command in others {
            if flow == Flow::Stop {
                break;
            }
            flow = self.handle(command);
        }
        flow
    }
}

impl Capture for Supervised {
    fn stop(self: Box<Self>) {
        Supervised::stop(*self);
    }
}

pub(crate) struct Supervised {
    handle: Handle,
    thread: Option<JoinHandle<()>>,
}

impl Supervised {
    pub(crate) fn handle(&self) -> Handle {
        self.handle.clone()
    }

    pub(crate) fn stop(mut self) {
        self.handle.send(Command::Stop);
        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
    }
}

pub(crate) fn start(params: Params) -> Result<Supervised, CaptureFault> {
    let mut core = Core::new(params);
    core.open_stream()?;
    let (tx, rx) = channel();
    let name = format!("meeting-audio-{:?}", core.channel).to_lowercase();
    let thread = std::thread::Builder::new()
        .name(name)
        .spawn(move || core.run(rx))
        .map_err(|error| {
            CaptureFault::Failed(format!("the audio thread did not start: {error}"))
        })?;
    Ok(Supervised {
        handle: Handle { tx },
        thread: Some(thread),
    })
}

#[cfg(test)]
mod tests;
