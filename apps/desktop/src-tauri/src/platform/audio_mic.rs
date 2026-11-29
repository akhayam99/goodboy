use std::ptr;
use std::slice;

use block2::RcBlock;
use objc2::rc::{autoreleasepool, Retained};
use objc2::runtime::{AnyObject, Bool};
use objc2::{class, msg_send};

use crate::platform::web_site_data::text_of;

#[link(name = "AVFoundation", kind = "framework")]
extern "C" {
    static AVAudioEngineConfigurationChangeNotification: *mut AnyObject;
}

const INPUT_BUS: usize = 0;
const BUFFER_FRAMES: u32 = 4_096;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum MicFault {
    NoInputDevice,
    Failed(String),
}

pub(crate) struct MicStream {
    engine: Retained<AnyObject>,
    observer: Option<Retained<AnyObject>>,
}

unsafe impl Send for MicStream {}

fn planes_of<'a>(data: *const *mut f32, channels: usize, frames: usize) -> Vec<&'a [f32]> {
    if data.is_null() {
        return Vec::new();
    }
    (0..channels)
        .filter_map(|channel| {
            let plane = unsafe { *data.add(channel) };
            (!plane.is_null()).then(|| unsafe { slice::from_raw_parts(plane, frames) })
        })
        .collect()
}

fn error_text(error: *mut AnyObject) -> String {
    if error.is_null() {
        return "the audio engine did not start".to_string();
    }
    text_of(unsafe { msg_send![error, localizedDescription] })
        .unwrap_or_else(|| "the audio engine did not start".to_string())
}

fn observe_changes(on_change: impl Fn() + Send + Sync + 'static) -> Option<Retained<AnyObject>> {
    let center: *mut AnyObject = unsafe { msg_send![class!(NSNotificationCenter), defaultCenter] };
    let handler = RcBlock::new(move |_notification: *mut AnyObject| on_change());
    let no_queue: *mut AnyObject = ptr::null_mut();
    let no_object: *mut AnyObject = ptr::null_mut();
    unsafe {
        msg_send![center, addObserverForName: AVAudioEngineConfigurationChangeNotification, object: no_object, queue: no_queue, usingBlock: &*handler]
    }
}

pub(crate) fn start_mic(
    on_audio: impl Fn(&[&[f32]], f64) + Send + Sync + 'static,
    on_change: impl Fn() + Send + Sync + 'static,
) -> Result<MicStream, MicFault> {
    autoreleasepool(|_| {
        let engine: Retained<AnyObject> = unsafe { msg_send![class!(AVAudioEngine), new] };
        let input: *mut AnyObject = unsafe { msg_send![&*engine, inputNode] };
        if input.is_null() {
            return Err(MicFault::NoInputDevice);
        }
        let format: *mut AnyObject = unsafe { msg_send![input, outputFormatForBus: INPUT_BUS] };
        if format.is_null() {
            return Err(MicFault::NoInputDevice);
        }
        let rate: f64 = unsafe { msg_send![format, sampleRate] };
        let channels: u32 = unsafe { msg_send![format, channelCount] };
        if rate <= 0.0 || channels == 0 {
            return Err(MicFault::NoInputDevice);
        }
        let handler = RcBlock::new(move |buffer: *mut AnyObject, _when: *mut AnyObject| {
            if buffer.is_null() {
                return;
            }
            let frames: u32 = unsafe { msg_send![buffer, frameLength] };
            let data: *const *mut f32 = unsafe { msg_send![buffer, floatChannelData] };
            let planes = planes_of(data, channels as usize, frames as usize);
            if !planes.is_empty() {
                on_audio(&planes, rate);
            }
        });
        let _: () = unsafe {
            msg_send![input, installTapOnBus: INPUT_BUS, bufferSize: BUFFER_FRAMES, format: format, block: &*handler]
        };
        let mut error: *mut AnyObject = ptr::null_mut();
        let did_start: Bool = unsafe { msg_send![&*engine, startAndReturnError: &mut error] };
        if !did_start.as_bool() {
            let message = error_text(error);
            let _: () = unsafe { msg_send![input, removeTapOnBus: INPUT_BUS] };
            return Err(MicFault::Failed(message));
        }
        Ok(MicStream {
            engine,
            observer: observe_changes(on_change),
        })
    })
}

impl Drop for MicStream {
    fn drop(&mut self) {
        autoreleasepool(|_| {
            if let Some(observer) = self.observer.take() {
                let center: *mut AnyObject =
                    unsafe { msg_send![class!(NSNotificationCenter), defaultCenter] };
                let _: () = unsafe { msg_send![center, removeObserver: &*observer] };
            }
            let input: *mut AnyObject = unsafe { msg_send![&*self.engine, inputNode] };
            if !input.is_null() {
                let _: () = unsafe { msg_send![input, removeTapOnBus: INPUT_BUS] };
            }
            let _: () = unsafe { msg_send![&*self.engine, stop] };
        });
    }
}
