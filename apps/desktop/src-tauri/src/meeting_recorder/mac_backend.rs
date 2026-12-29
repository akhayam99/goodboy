use std::process::Stdio;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;

use super::call_audio::{self, Feed, Handle, LiveStream, Params, Source, SystemClock};
use super::capture::{Capture, CaptureBackend, CaptureFault, CaptureSink, Channel};
use super::resample::{mono_of_buffers, Resampler};
use crate::platform::audio_mic::{start_mic, MicFault, MicStream};
use crate::platform::audio_permission::{microphone_access, request_microphone, Access};
use crate::platform::audio_system::{
    is_available, is_output_running, output_signature, start_system, OutputSignature, SystemFault,
    SystemStream,
};
use crate::proc::detach::launch;
use crate::proc::program::program;

const PROMPT_WAIT: Duration = Duration::from_secs(120);
const PROBE_PLAYER: &str = "/usr/bin/afplay";
const PROBE_SOUND: &str = "/System/Library/Sounds/Tink.aiff";
const PROBE_VOLUME: &str = "0.3";

pub(crate) struct MacBackend;

struct MicLive {
    _stream: MicStream,
}

impl LiveStream for MicLive {}

struct CallLive {
    _stream: SystemStream,
}

impl LiveStream for CallLive {}

struct MicSource {
    route: Arc<OnceLock<Handle>>,
}

struct CallSource {
    opened_on: Mutex<Option<OutputSignature>>,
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

fn pushing(feed: Feed) -> impl Fn(&[(usize, &[f32])], f64) + Send + Sync + 'static {
    let resampler: Mutex<Option<(f64, Resampler)>> = Mutex::new(None);
    move |buffers, rate| {
        let mono = mono_of_buffers(buffers);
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
        feed.push(active.process(&mono));
    }
}

impl Source for MicSource {
    fn open(&self, feed: Feed) -> Result<Box<dyn LiveStream>, CaptureFault> {
        mic_permission()?;
        let push = pushing(feed);
        let on_audio = move |planes: &[&[f32]], rate: f64| {
            let buffers: Vec<(usize, &[f32])> = planes.iter().map(|plane| (1, *plane)).collect();
            push(&buffers, rate);
        };
        let route = Arc::clone(&self.route);
        let on_change = move || {
            if let Some(handle) = route.get() {
                handle.send(call_audio::Command::RouteChanged);
            }
        };
        match start_mic(on_audio, on_change) {
            Ok(stream) => Ok(Box::new(MicLive { _stream: stream })),
            Err(MicFault::NoInputDevice) => Err(CaptureFault::NotAvailable),
            Err(MicFault::Failed(message)) => Err(CaptureFault::Failed(message)),
        }
    }
}

fn play_probe_sound() {
    let mut command = program(PROBE_PLAYER);
    command
        .args(["-v", PROBE_VOLUME, PROBE_SOUND])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    if let Err(error) = launch(&mut command) {
        log::warn!("the call audio test sound did not play: {error}");
    }
}

impl Source for CallSource {
    fn open(&self, feed: Feed) -> Result<Box<dyn LiveStream>, CaptureFault> {
        if !is_available() {
            return Err(CaptureFault::NotAvailable);
        }
        if let Ok(mut guard) = self.opened_on.lock() {
            *guard = output_signature();
        }
        match start_system(pushing(feed)) {
            Ok(stream) => Ok(Box::new(CallLive { _stream: stream })),
            Err(SystemFault::NotAvailable) => Err(CaptureFault::NotAvailable),
            Err(SystemFault::Failed(message)) => Err(CaptureFault::Failed(message)),
        }
    }

    fn is_output_running(&self) -> bool {
        is_output_running()
    }

    fn is_stale(&self) -> bool {
        let Ok(guard) = self.opened_on.lock() else {
            return false;
        };
        match (*guard, output_signature()) {
            (Some(opened), Some(now)) => opened != now,
            _ => false,
        }
    }

    fn play_probe(&self) {
        play_probe_sound();
    }
}

impl CaptureBackend for MacBackend {
    fn is_available(&self) -> bool {
        true
    }

    fn start(&self, channel: Channel, sink: CaptureSink) -> Result<Box<dyn Capture>, CaptureFault> {
        let route = Arc::new(OnceLock::new());
        let (source, is_watching_tap): (Arc<dyn Source>, bool) = match channel {
            Channel::Mic => (
                Arc::new(MicSource {
                    route: Arc::clone(&route),
                }),
                false,
            ),
            Channel::System => (
                Arc::new(CallSource {
                    opened_on: Mutex::new(None),
                }),
                true,
            ),
        };
        let supervised = call_audio::start(Params {
            channel,
            source,
            sink,
            clock: Arc::new(SystemClock),
            is_watching_tap,
        })?;
        let _ = route.set(supervised.handle());
        Ok(Box::new(supervised))
    }
}
