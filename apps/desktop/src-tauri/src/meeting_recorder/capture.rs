use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use serde::Serialize;

pub(crate) const SAMPLE_RATE: u32 = 16_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum Channel {
    Mic,
    System,
}

pub(crate) const CHANNELS: [Channel; 2] = [Channel::Mic, Channel::System];

#[derive(Debug, Clone, PartialEq, Eq)]
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub(crate) enum CaptureFault {
    Denied,
    NotAvailable,
    DeviceLost(String),
    Failed(String),
}

#[derive(Debug, Clone, PartialEq)]
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub(crate) enum CaptureEvent {
    Samples(Channel, Vec<f32>),
    Heard(Channel),
    Fault(Channel, CaptureFault),
}

pub(crate) type CaptureSink = Arc<dyn Fn(CaptureEvent) + Send + Sync>;

#[derive(Default)]
pub(crate) struct MicGate {
    is_closed: AtomicBool,
}

impl MicGate {
    pub(crate) fn is_closed(&self) -> bool {
        self.is_closed.load(Ordering::SeqCst)
    }

    pub(crate) fn set_closed(&self, is_closed: bool) {
        self.is_closed.store(is_closed, Ordering::SeqCst);
    }
}

pub(crate) fn gated(sink: CaptureSink, gate: Arc<MicGate>) -> CaptureSink {
    Arc::new(move |event| match event {
        CaptureEvent::Samples(Channel::Mic, mut samples) if gate.is_closed() => {
            samples.fill(0.0);
            sink(CaptureEvent::Samples(Channel::Mic, samples));
        }
        other => sink(other),
    })
}

pub(crate) trait Capture: Send {
    fn stop(self: Box<Self>);
}

pub(crate) trait CaptureBackend: Send + Sync {
    fn is_available(&self) -> bool;

    fn start(&self, channel: Channel, sink: CaptureSink) -> Result<Box<dyn Capture>, CaptureFault>;
}

#[cfg(any(not(target_os = "macos"), test))]
pub(crate) struct UnavailableBackend;

#[cfg(any(not(target_os = "macos"), test))]
impl CaptureBackend for UnavailableBackend {
    fn is_available(&self) -> bool {
        false
    }

    fn start(
        &self,
        _channel: Channel,
        _sink: CaptureSink,
    ) -> Result<Box<dyn Capture>, CaptureFault> {
        Err(CaptureFault::NotAvailable)
    }
}

#[cfg(test)]
mod tests {
    use super::{
        gated, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel, MicGate,
        UnavailableBackend,
    };
    use std::sync::{Arc, Mutex};

    fn collecting() -> (CaptureSink, Arc<Mutex<Vec<CaptureEvent>>>) {
        let seen = Arc::new(Mutex::new(Vec::new()));
        let writer = Arc::clone(&seen);
        let sink: CaptureSink = Arc::new(move |event| writer.lock().expect("lock").push(event));
        (sink, seen)
    }

    #[test]
    fn an_open_gate_hands_every_event_on_untouched() {
        let (sink, seen) = collecting();
        let gate = Arc::new(MicGate::default());
        let sink = gated(sink, Arc::clone(&gate));
        sink(CaptureEvent::Samples(Channel::Mic, vec![0.3; 4]));
        sink(CaptureEvent::Samples(Channel::System, vec![0.2; 4]));
        assert_eq!(
            *seen.lock().expect("lock"),
            [
                CaptureEvent::Samples(Channel::Mic, vec![0.3; 4]),
                CaptureEvent::Samples(Channel::System, vec![0.2; 4]),
            ]
        );
    }

    #[test]
    fn a_closed_gate_zero_fills_the_mic_and_never_drops_a_sample() {
        let (sink, seen) = collecting();
        let gate = Arc::new(MicGate::default());
        let sink = gated(sink, Arc::clone(&gate));
        gate.set_closed(true);
        sink(CaptureEvent::Samples(Channel::Mic, vec![0.3; 480]));
        assert_eq!(
            *seen.lock().expect("lock"),
            [CaptureEvent::Samples(Channel::Mic, vec![0.0; 480])]
        );
    }

    #[test]
    fn a_closed_gate_leaves_the_call_and_the_faults_alone() {
        let (sink, seen) = collecting();
        let gate = Arc::new(MicGate::default());
        let sink = gated(sink, Arc::clone(&gate));
        gate.set_closed(true);
        sink(CaptureEvent::Samples(Channel::System, vec![0.2; 8]));
        sink(CaptureEvent::Heard(Channel::System));
        sink(CaptureEvent::Fault(Channel::Mic, CaptureFault::Denied));
        assert_eq!(
            *seen.lock().expect("lock"),
            [
                CaptureEvent::Samples(Channel::System, vec![0.2; 8]),
                CaptureEvent::Heard(Channel::System),
                CaptureEvent::Fault(Channel::Mic, CaptureFault::Denied),
            ]
        );
    }

    #[test]
    fn reopening_the_gate_brings_the_mic_back() {
        let (sink, seen) = collecting();
        let gate = Arc::new(MicGate::default());
        let sink = gated(sink, Arc::clone(&gate));
        gate.set_closed(true);
        gate.set_closed(false);
        sink(CaptureEvent::Samples(Channel::Mic, vec![0.3; 3]));
        assert_eq!(
            *seen.lock().expect("lock"),
            [CaptureEvent::Samples(Channel::Mic, vec![0.3; 3])]
        );
    }

    #[test]
    fn the_unavailable_backend_reports_not_available_for_every_channel() {
        let backend = UnavailableBackend;
        assert!(!backend.is_available());
        for channel in super::CHANNELS {
            let sink: super::CaptureSink = Arc::new(|_| {});
            assert_eq!(
                backend.start(channel, sink).err(),
                Some(CaptureFault::NotAvailable)
            );
        }
    }

    #[test]
    fn a_channel_serializes_in_kebab_case() {
        assert_eq!(
            serde_json::to_value(Channel::System).expect("serializes"),
            serde_json::json!("system")
        );
    }
}
