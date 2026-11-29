use super::capture::{Capture, CaptureBackend, CaptureFault, CaptureSink, Channel};

pub(crate) struct MacBackend;

impl CaptureBackend for MacBackend {
    fn is_available(&self) -> bool {
        false
    }

    fn start(&self, _channel: Channel, _sink: CaptureSink) -> Result<Box<dyn Capture>, CaptureFault> {
        Err(CaptureFault::NotAvailable)
    }
}
