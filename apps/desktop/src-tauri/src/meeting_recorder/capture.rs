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
    use super::{CaptureBackend, CaptureFault, Channel, UnavailableBackend};
    use std::sync::Arc;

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
