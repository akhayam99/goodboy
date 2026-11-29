use std::collections::VecDeque;
use std::sync::atomic::{AtomicI64, AtomicUsize, Ordering};
use std::sync::mpsc::channel;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use super::{
    start, Clock, Command, Core, Feed, Flow, LiveStream, Params, Source, RETRY_DELAYS, SETTLE,
};
use crate::meeting_recorder::capture::{CaptureEvent, CaptureFault, CaptureSink, Channel};
use crate::meeting_recorder::tap_watch::{PROBE_WAIT_MS, SUSTAINED_ZERO_MS};

struct FakeClock {
    now: AtomicI64,
    slept: Mutex<Vec<Duration>>,
}

impl FakeClock {
    fn new() -> Self {
        FakeClock {
            now: AtomicI64::new(1_000_000),
            slept: Mutex::new(Vec::new()),
        }
    }

    fn advance(&self, ms: i64) {
        self.now.fetch_add(ms, Ordering::SeqCst);
    }

    fn naps(&self) -> Vec<Duration> {
        self.slept.lock().expect("lock").clone()
    }
}

impl Clock for FakeClock {
    fn now_ms(&self) -> i64 {
        self.now.load(Ordering::SeqCst)
    }

    fn sleep(&self, duration: Duration) {
        self.slept.lock().expect("lock").push(duration);
        self.advance(duration.as_millis() as i64);
    }
}

struct FakeStream {
    live: Arc<AtomicUsize>,
}

impl LiveStream for FakeStream {}

impl Drop for FakeStream {
    fn drop(&mut self) {
        self.live.fetch_sub(1, Ordering::SeqCst);
    }
}

struct FakeSource {
    opens: AtomicUsize,
    live: Arc<AtomicUsize>,
    probes: AtomicUsize,
    is_stale: Mutex<bool>,
    is_running: Mutex<bool>,
    faults: Mutex<VecDeque<CaptureFault>>,
    feeds: Mutex<Vec<Feed>>,
}

impl FakeSource {
    fn new() -> Arc<Self> {
        Arc::new(FakeSource {
            opens: AtomicUsize::new(0),
            live: Arc::new(AtomicUsize::new(0)),
            probes: AtomicUsize::new(0),
            is_stale: Mutex::new(false),
            is_running: Mutex::new(false),
            faults: Mutex::new(VecDeque::new()),
            feeds: Mutex::new(Vec::new()),
        })
    }

    fn fail_next(&self, fault: CaptureFault) {
        self.faults.lock().expect("lock").push_back(fault);
    }

    fn make_stale(&self) {
        *self.is_stale.lock().expect("lock") = true;
    }

    fn set_output_running(&self, is_running: bool) {
        *self.is_running.lock().expect("lock") = is_running;
    }

    fn opens(&self) -> usize {
        self.opens.load(Ordering::SeqCst)
    }

    fn live(&self) -> usize {
        self.live.load(Ordering::SeqCst)
    }

    fn probes(&self) -> usize {
        self.probes.load(Ordering::SeqCst)
    }

    fn feed(&self) -> Feed {
        self.feeds
            .lock()
            .expect("lock")
            .last()
            .expect("a stream was opened")
            .clone()
    }
}

impl Source for FakeSource {
    fn open(&self, feed: Feed) -> Result<Box<dyn LiveStream>, CaptureFault> {
        self.opens.fetch_add(1, Ordering::SeqCst);
        if let Some(fault) = self.faults.lock().expect("lock").pop_front() {
            return Err(fault);
        }
        self.feeds.lock().expect("lock").push(feed);
        *self.is_stale.lock().expect("lock") = false;
        self.live.fetch_add(1, Ordering::SeqCst);
        Ok(Box::new(FakeStream {
            live: Arc::clone(&self.live),
        }))
    }

    fn is_output_running(&self) -> bool {
        *self.is_running.lock().expect("lock")
    }

    fn is_stale(&self) -> bool {
        *self.is_stale.lock().expect("lock")
    }

    fn play_probe(&self) {
        self.probes.fetch_add(1, Ordering::SeqCst);
    }
}

struct Rig {
    source: Arc<FakeSource>,
    clock: Arc<FakeClock>,
    events: Arc<Mutex<Vec<CaptureEvent>>>,
}

impl Rig {
    fn new() -> Self {
        Rig {
            source: FakeSource::new(),
            clock: Arc::new(FakeClock::new()),
            events: Arc::new(Mutex::new(Vec::new())),
        }
    }

    fn params(&self, channel: Channel, is_watching_tap: bool) -> Params {
        let events = Arc::clone(&self.events);
        let sink: CaptureSink = Arc::new(move |event| events.lock().expect("lock").push(event));
        Params {
            channel,
            source: self.source.clone(),
            sink,
            clock: self.clock.clone(),
            is_watching_tap,
        }
    }

    fn core(&self, channel: Channel, is_watching_tap: bool) -> Core {
        let mut core = Core::new(self.params(channel, is_watching_tap));
        core.open_stream().expect("the first open works");
        core
    }

    fn zero_samples(&self) -> usize {
        self.events
            .lock()
            .expect("lock")
            .iter()
            .map(|event| match event {
                CaptureEvent::Samples(_, samples) if samples.iter().all(|value| *value == 0.0) => {
                    samples.len()
                }
                _ => 0,
            })
            .sum()
    }

    fn faults(&self) -> Vec<(Channel, CaptureFault)> {
        self.events
            .lock()
            .expect("lock")
            .iter()
            .filter_map(|event| match event {
                CaptureEvent::Fault(channel, fault) => Some((*channel, fault.clone())),
                _ => None,
            })
            .collect()
    }

    fn heard(&self) -> usize {
        self.events
            .lock()
            .expect("lock")
            .iter()
            .filter(|event| matches!(event, CaptureEvent::Heard(_)))
            .count()
    }
}

fn tick_through(core: &mut Core, rig: &Rig, ms: i64) -> Flow {
    let mut flow = Flow::Continue;
    for _ in 0..ms / 1_000 {
        rig.clock.advance(1_000);
        flow = core.tick();
        if flow == Flow::Stop {
            break;
        }
    }
    flow
}

fn samples_in(duration: Duration) -> usize {
    duration.as_millis() as usize * 16
}

#[test]
fn a_refused_first_open_is_returned_to_the_caller() {
    let rig = Rig::new();
    rig.source.fail_next(CaptureFault::Denied);
    let result = start(rig.params(Channel::System, true));
    assert_eq!(result.err(), Some(CaptureFault::Denied));
    assert_eq!(rig.source.live(), 0);
}

#[test]
fn a_route_change_rebuilds_the_stream() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::System, true);
    assert_eq!(core.handle(Command::RouteChanged), Flow::Continue);
    assert_eq!(rig.source.opens(), 2);
    assert_eq!(rig.source.live(), 1);
    assert_eq!(rig.zero_samples(), 0);
}

#[test]
fn the_settle_pause_before_a_rebuild_is_part_of_the_marked_gap() {
    let rig = Rig::new();
    let (tx, rx) = channel();
    let core = rig.core(Channel::System, true);
    tx.send(Command::RouteChanged).expect("send");
    tx.send(Command::Stop).expect("send");
    core.run(rx);
    assert_eq!(rig.clock.naps(), vec![SETTLE]);
    assert_eq!(rig.zero_samples(), samples_in(SETTLE));
}

#[test]
fn a_burst_of_route_changes_rebuilds_once() {
    let rig = Rig::new();
    let (tx, rx) = channel();
    let core = rig.core(Channel::Mic, false);
    for _ in 0..4 {
        tx.send(Command::RouteChanged).expect("send");
    }
    tx.send(Command::Stop).expect("send");
    core.run(rx);
    assert_eq!(rig.source.opens(), 2);
    assert_eq!(rig.source.live(), 0);
}

#[test]
fn a_clock_jump_between_ticks_reads_as_sleep_and_wake_and_rebuilds_with_silence() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::System, true);
    assert_eq!(core.tick(), Flow::Continue);
    rig.clock.advance(30_000);
    assert_eq!(core.tick(), Flow::Continue);
    assert_eq!(rig.source.opens(), 2);
    assert_eq!(rig.source.live(), 1);
    assert_eq!(rig.zero_samples(), 30_000 * 16);
}

#[test]
fn normal_ticks_never_read_as_a_suspend() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::Mic, false);
    for _ in 0..60 {
        rig.clock.advance(1_000);
        assert_eq!(core.tick(), Flow::Continue);
    }
    assert_eq!(rig.source.opens(), 1);
}

#[test]
fn a_long_sleep_fills_at_most_two_minutes_of_silence() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::System, true);
    rig.clock.advance(8 * 3_600_000);
    let _ = core.tick();
    assert_eq!(rig.zero_samples(), 120_000 * 16);
}

#[test]
fn an_output_device_change_seen_by_the_source_rebuilds_after_a_settle_pause() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::System, true);
    rig.source.make_stale();
    assert_eq!(core.tick(), Flow::Continue);
    assert_eq!(rig.source.opens(), 2);
    assert_eq!(rig.clock.naps(), vec![SETTLE]);
    assert_eq!(rig.zero_samples(), samples_in(SETTLE));
    assert_eq!(core.tick(), Flow::Continue);
    assert_eq!(rig.source.opens(), 2);
}

#[test]
fn a_rebuild_retries_with_pauses_and_then_works() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::System, true);
    rig.source
        .fail_next(CaptureFault::Failed("busy".to_string()));
    rig.source
        .fail_next(CaptureFault::Failed("busy".to_string()));
    assert_eq!(core.handle(Command::RouteChanged), Flow::Continue);
    assert_eq!(rig.clock.naps(), RETRY_DELAYS.to_vec());
    assert_eq!(rig.source.live(), 1);
    assert_eq!(rig.faults(), Vec::new());
    let retry_ms: u128 = RETRY_DELAYS.iter().map(Duration::as_millis).sum();
    assert_eq!(rig.zero_samples(), retry_ms as usize * 16);
}

#[test]
fn a_rebuild_that_never_works_reports_the_lost_device_and_stops() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::Mic, false);
    for _ in 0..3 {
        rig.source
            .fail_next(CaptureFault::Failed("gone".to_string()));
    }
    assert_eq!(core.handle(Command::RouteChanged), Flow::Stop);
    assert_eq!(
        rig.faults(),
        vec![(Channel::Mic, CaptureFault::DeviceLost("gone".to_string()))]
    );
    assert_eq!(rig.source.live(), 0);
}

#[test]
fn a_rebuild_refused_by_the_user_reports_denied() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::System, true);
    for _ in 0..3 {
        rig.source.fail_next(CaptureFault::Denied);
    }
    assert_eq!(core.handle(Command::RouteChanged), Flow::Stop);
    assert_eq!(rig.faults(), vec![(Channel::System, CaptureFault::Denied)]);
}

#[test]
fn stop_closes_the_stream_without_filling_a_gap() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::System, true);
    assert_eq!(core.handle(Command::Stop), Flow::Stop);
    assert_eq!(rig.source.live(), 0);
    assert_eq!(rig.zero_samples(), 0);
}

#[test]
fn the_first_audible_buffer_reports_heard_once() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::System, true);
    assert_eq!(core.tick(), Flow::Continue);
    assert_eq!(rig.heard(), 0);
    rig.source.feed().push(vec![0.0, 0.2, 0.0]);
    let _ = core.tick();
    let _ = core.tick();
    rig.source.feed().push(vec![0.1]);
    let _ = core.tick();
    assert_eq!(rig.heard(), 1);
}

#[test]
fn a_buffer_of_exact_zeros_is_not_a_signal() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::System, true);
    rig.source.feed().push(vec![0.0; 4_096]);
    let _ = core.tick();
    assert_eq!(rig.heard(), 0);
}

#[test]
fn the_microphone_channel_never_runs_the_tap_checks() {
    let rig = Rig::new();
    rig.source.set_output_running(true);
    let mut core = rig.core(Channel::Mic, false);
    for _ in 0..200 {
        rig.clock.advance(1_000);
        assert_eq!(core.tick(), Flow::Continue);
    }
    assert_eq!(rig.heard(), 0);
    assert_eq!(rig.faults(), Vec::new());
    assert_eq!(rig.source.probes(), 0);
}

#[test]
fn ten_minutes_of_silence_with_nothing_playing_is_not_an_error() {
    let rig = Rig::new();
    let mut core = rig.core(Channel::System, true);
    for _ in 0..600 {
        rig.source.feed().push(vec![0.0; 160]);
        rig.clock.advance(1_000);
        assert_eq!(core.tick(), Flow::Continue);
    }
    assert_eq!(rig.faults(), Vec::new());
    assert_eq!(rig.source.probes(), 0);
}

#[test]
fn zeros_while_a_call_plays_get_one_test_sound_and_then_a_denied_verdict() {
    let rig = Rig::new();
    rig.source.set_output_running(true);
    let mut core = rig.core(Channel::System, true);
    assert_eq!(core.tick(), Flow::Continue);
    assert_eq!(
        tick_through(&mut core, &rig, SUSTAINED_ZERO_MS),
        Flow::Continue
    );
    assert_eq!(rig.source.probes(), 1);
    assert_eq!(rig.source.opens(), 2);
    assert_eq!(rig.faults(), Vec::new());
    assert_eq!(tick_through(&mut core, &rig, PROBE_WAIT_MS), Flow::Stop);
    assert_eq!(rig.faults(), vec![(Channel::System, CaptureFault::Denied)]);
    assert_eq!(rig.source.probes(), 1);
}

#[test]
fn a_test_sound_that_is_heard_proves_the_permission() {
    let rig = Rig::new();
    rig.source.set_output_running(true);
    let mut core = rig.core(Channel::System, true);
    let _ = core.tick();
    let _ = tick_through(&mut core, &rig, SUSTAINED_ZERO_MS);
    assert_eq!(rig.source.probes(), 1);
    rig.source.feed().push(vec![0.4; 160]);
    assert_eq!(tick_through(&mut core, &rig, PROBE_WAIT_MS), Flow::Continue);
    assert_eq!(rig.heard(), 1);
    assert_eq!(rig.faults(), Vec::new());
}

#[test]
fn the_supervisor_thread_stops_cleanly_and_releases_the_stream() {
    let rig = Rig::new();
    let running = start(rig.params(Channel::Mic, false)).expect("starts");
    assert_eq!(rig.source.live(), 1);
    running.handle().send(Command::RouteChanged);
    running.stop();
    assert_eq!(rig.source.live(), 0);
}
