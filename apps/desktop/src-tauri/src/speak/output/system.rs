use std::sync::Arc;

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{ErrorKind, SampleFormat};

use super::{DeviceFault, Lost, Opened, Output, DEVICE_FAILED, NO_DEVICE};
use crate::speak::player::{Format, Player};

pub(crate) struct SystemOutput;

struct SystemStream {
    device: String,
    _stream: cpal::Stream,
}

impl Opened for SystemStream {
    fn device(&self) -> &str {
        &self.device
    }
}

fn failed(error: impl std::fmt::Display) -> DeviceFault {
    DeviceFault {
        reason: DEVICE_FAILED,
        message: format!("the sound output did not open: {error}"),
    }
}

pub(crate) fn is_passing(kind: ErrorKind) -> bool {
    matches!(kind, ErrorKind::DeviceChanged | ErrorKind::Xrun)
}

impl Output for SystemOutput {
    fn default_device(&self) -> Option<String> {
        let device = cpal::default_host().default_output_device()?;
        device.id().ok().map(|id| id.to_string())
    }

    fn is_on_speakers(&self) -> bool {
        crate::platform::audio_output::is_on_own_speakers()
    }

    fn open(&self, player: Arc<Player>, on_lost: Lost) -> Result<Box<dyn Opened>, DeviceFault> {
        let Some(device) = cpal::default_host().default_output_device() else {
            return Err(DeviceFault {
                reason: NO_DEVICE,
                message: "no sound output is connected".to_string(),
            });
        };
        let name = device.id().map_err(failed)?.to_string();
        let supported = device.default_output_config().map_err(failed)?;
        if supported.sample_format() != SampleFormat::F32 {
            return Err(failed("the device does not take float samples"));
        }
        let config = supported.config();
        let format = Format {
            channels: usize::from(config.channels),
            rate: config.sample_rate,
        };
        let stream = device
            .build_output_stream(
                config,
                move |out: &mut [f32], info: &cpal::OutputCallbackInfo| {
                    let stamp = info.timestamp();
                    let delay = stamp.playback.duration_since(stamp.callback);
                    player.fill(out, format, delay);
                },
                move |error: cpal::Error| {
                    if is_passing(error.kind()) {
                        return;
                    }
                    log::warn!("[speak] output_lost reason={error}");
                    on_lost();
                },
                None,
            )
            .map_err(failed)?;
        stream.play().map_err(failed)?;
        Ok(Box::new(SystemStream {
            device: name,
            _stream: stream,
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_moved_default_device_and_a_late_buffer_do_not_end_the_stream() {
        assert!(is_passing(ErrorKind::DeviceChanged));
        assert!(is_passing(ErrorKind::Xrun));
        assert!(!is_passing(ErrorKind::DeviceNotAvailable));
        assert!(!is_passing(ErrorKind::StreamInvalidated));
    }
}
