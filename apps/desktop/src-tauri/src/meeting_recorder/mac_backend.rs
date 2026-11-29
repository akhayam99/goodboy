use std::sync::{Arc, Mutex};
use std::time::Duration;

use super::capture::{Capture, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel};
use super::resample::{mono_of, Resampler};
use crate::platform::audio_mic::{start_mic, MicFault, MicStream};
use crate::platform::audio_permission::{
    microphone_access, request_microphone, request_screen, screen_access, Access,
};
use crate::platform::audio_system::{is_available, start_system, SystemFault, SystemStream};

const PROMPT_WAIT: Duration = Duration::from_secs(120);

pub(crate) struct MacBackend;

struct MicCapture {
    _stream: MicStream,
}

struct SystemCapture {
    _stream: SystemStream,
}

impl Capture for MicCapture {
    fn stop(self: Box<Self>) {}
}

impl Capture for SystemCapture {
    fn stop(self: Box<Self>) {}
}

fn mic_permission() -> Result<(), CaptureFault> {
    let access = match microphone_access() {
        Access::Undetermined => request_microphone(PROMPT_WAIT),
        known => known,
    };
    match access {
        Access::Granted => Ok(()),
        Access::Denied | Access::Undetermined => Err(CaptureFault::Denied),
    }
}

fn screen_permission() -> Result<(), CaptureFault> {
    let access = match screen_access() {
        Access::Granted => Access::Granted,
        _ => request_screen(),
    };
    match access {
        Access::Granted => Ok(()),
        Access::Denied | Access::Undetermined => Err(CaptureFault::Denied),
    }
}

fn start_microphone(sink: CaptureSink) -> Result<Box<dyn Capture>, CaptureFault> {
    mic_permission()?;
    let resampler: Mutex<Option<(f64, Resampler)>> = Mutex::new(None);
    let samples_sink = Arc::clone(&sink);
    let on_audio = move |planes: &[&[f32]], rate: f64| {
        let mono = mono_of(planes);
        let Ok(mut guard) = resampler.lock() else {
            return;
        };
        let is_current = guard
            .as_ref()
            .is_some_and(|(own, _)| (*own - rate).abs() < 0.5);
        if !is_current {
            *guard = Some((rate, Resampler::new(rate)));
        }
        let Some((_, active)) = guard.as_mut() else {
            return;
        };
        let samples = active.process(&mono);
        if !samples.is_empty() {
            samples_sink(CaptureEvent::Samples(Channel::Mic, samples));
        }
    };
    let on_change = move || {
        sink(CaptureEvent::Fault(
            Channel::Mic,
            CaptureFault::DeviceLost("The microphone changed. Start recording again.".to_string()),
        ));
    };
    match start_mic(on_audio, on_change) {
        Ok(stream) => Ok(Box::new(MicCapture { _stream: stream })),
        Err(MicFault::NoInputDevice) => Err(CaptureFault::NotAvailable),
        Err(MicFault::Failed(message)) => Err(CaptureFault::Failed(message)),
    }
}

fn start_call_audio(sink: CaptureSink) -> Result<Box<dyn Capture>, CaptureFault> {
    if !is_available() {
        return Err(CaptureFault::NotAvailable);
    }
    screen_permission()?;
    let on_audio = move |samples: &[f32]| {
        sink(CaptureEvent::Samples(Channel::System, samples.to_vec()));
    };
    match start_system(on_audio) {
        Ok(stream) => Ok(Box::new(SystemCapture { _stream: stream })),
        Err(SystemFault::NotAvailable) => Err(CaptureFault::NotAvailable),
        Err(SystemFault::Denied) => Err(CaptureFault::Denied),
        Err(SystemFault::Failed(message)) => Err(CaptureFault::Failed(message)),
    }
}

impl CaptureBackend for MacBackend {
    fn is_available(&self) -> bool {
        true
    }

    fn start(&self, channel: Channel, sink: CaptureSink) -> Result<Box<dyn Capture>, CaptureFault> {
        match channel {
            Channel::Mic => start_microphone(sink),
            Channel::System => start_call_audio(sink),
        }
    }
}
