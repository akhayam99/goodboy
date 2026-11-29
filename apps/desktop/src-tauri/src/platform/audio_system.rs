use std::ffi::{c_char, c_void};
use std::ptr;
use std::sync::mpsc;
use std::time::Duration;

use block2::RcBlock;
use objc2::rc::{autoreleasepool, Allocated, Retained};
use objc2::runtime::{AnyClass, AnyObject, Bool, NSObject, NSObjectProtocol};
use objc2::{class, define_class, extern_protocol, msg_send, AnyThread, DefinedClass};

use crate::platform::web_site_data::text_of;

const FRAMEWORK_PATH: &std::ffi::CStr =
    c"/System/Library/Frameworks/ScreenCaptureKit.framework/ScreenCaptureKit";
const QUEUE_LABEL: &std::ffi::CStr = c"goodboy.meeting.system-audio";
const OUTPUT_TYPE_AUDIO: isize = 1;
const USER_DECLINED_CODE: isize = -3801;
const SAMPLE_RATE: isize = 16_000;
const CHANNEL_COUNT: isize = 1;
const TINY_FRAME: usize = 2;
const SAMPLE_BYTES: usize = 4;
const ANSWER_WAIT: Duration = Duration::from_secs(10);
const STOP_WAIT: Duration = Duration::from_secs(2);

#[link(name = "CoreMedia", kind = "framework")]
extern "C" {
    fn CMSampleBufferIsValid(buffer: *const c_void) -> u8;
    fn CMSampleBufferGetDataBuffer(buffer: *const c_void) -> *const c_void;
    fn CMBlockBufferGetDataLength(block: *const c_void) -> usize;
    fn CMBlockBufferCopyDataBytes(
        block: *const c_void,
        offset: usize,
        length: usize,
        destination: *mut c_void,
    ) -> i32;
}

extern "C" {
    fn dispatch_queue_create(label: *const c_char, attributes: *const c_void) -> *mut AnyObject;
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum SystemFault {
    NotAvailable,
    Denied,
    Failed(String),
}

type OnAudio = Box<dyn Fn(&[f32]) + Send + Sync>;

struct OutputState {
    on_audio: OnAudio,
}

extern_protocol!(
    #[allow(clippy::missing_safety_doc)]
    unsafe trait SCStreamOutput: NSObjectProtocol {}
);

define_class!(
    #[unsafe(super(NSObject))]
    #[name = "GoodboySystemAudioOutput"]
    #[ivars = OutputState]
    struct SystemAudioOutput;

    unsafe impl NSObjectProtocol for SystemAudioOutput {}

    unsafe impl SCStreamOutput for SystemAudioOutput {}

    impl SystemAudioOutput {
        #[unsafe(method(stream:didOutputSampleBuffer:ofType:))]
        fn stream_did_output(&self, _stream: *mut AnyObject, buffer: *const c_void, kind: isize) {
            if kind != OUTPUT_TYPE_AUDIO {
                return;
            }
            if let Some(samples) = samples_of(buffer) {
                (self.ivars().on_audio)(&samples);
            }
        }
    }
);

struct Handoff(Option<Retained<AnyObject>>);

unsafe impl Send for Handoff {}

pub(crate) struct SystemStream {
    stream: Retained<AnyObject>,
    _output: Retained<SystemAudioOutput>,
    _queue: Retained<AnyObject>,
}

unsafe impl Send for SystemStream {}

fn samples_of(buffer: *const c_void) -> Option<Vec<f32>> {
    if buffer.is_null() || unsafe { CMSampleBufferIsValid(buffer) } == 0 {
        return None;
    }
    let block = unsafe { CMSampleBufferGetDataBuffer(buffer) };
    if block.is_null() {
        return None;
    }
    let count = unsafe { CMBlockBufferGetDataLength(block) } / SAMPLE_BYTES;
    if count == 0 {
        return None;
    }
    let mut samples = vec![0.0_f32; count];
    let status = unsafe {
        CMBlockBufferCopyDataBytes(
            block,
            0,
            count * SAMPLE_BYTES,
            samples.as_mut_ptr().cast::<c_void>(),
        )
    };
    (status == 0).then_some(samples)
}

fn load_framework() -> bool {
    let handle = unsafe { libc::dlopen(FRAMEWORK_PATH.as_ptr(), libc::RTLD_LAZY) };
    !handle.is_null() && AnyClass::get(c"SCStream").is_some()
}

fn fault_of(error: *mut AnyObject) -> SystemFault {
    let code: isize = unsafe { msg_send![error, code] };
    if code == USER_DECLINED_CODE {
        return SystemFault::Denied;
    }
    SystemFault::Failed(
        text_of(unsafe { msg_send![error, localizedDescription] })
            .unwrap_or_else(|| "call audio could not be captured".to_string()),
    )
}

fn display_answer(content: *mut AnyObject, error: *mut AnyObject) -> Result<Handoff, SystemFault> {
    if !error.is_null() {
        return Err(fault_of(error));
    }
    if content.is_null() {
        return Err(SystemFault::Failed(
            "no display to capture from".to_string(),
        ));
    }
    let displays: *mut AnyObject = unsafe { msg_send![content, displays] };
    let first: *mut AnyObject = unsafe { msg_send![displays, firstObject] };
    Ok(Handoff(unsafe { Retained::retain(first) }))
}

fn first_display() -> Result<Retained<AnyObject>, SystemFault> {
    let (sender, receiver) = mpsc::sync_channel::<Result<Handoff, SystemFault>>(1);
    let handler = RcBlock::new(move |content: *mut AnyObject, error: *mut AnyObject| {
        let _ = sender.try_send(display_answer(content, error));
    });
    let _: () = unsafe {
        msg_send![class!(SCShareableContent), getShareableContentWithCompletionHandler: &*handler]
    };
    let answer = receiver.recv_timeout(ANSWER_WAIT).map_err(|_| {
        SystemFault::Failed("macOS did not answer the capture request".to_string())
    })??;
    answer
        .0
        .ok_or_else(|| SystemFault::Failed("no display to capture from".to_string()))
}

fn new_filter(display: &AnyObject) -> Retained<AnyObject> {
    let none: *mut AnyObject = unsafe { msg_send![class!(NSArray), array] };
    let allocated: Allocated<AnyObject> = unsafe { msg_send![class!(SCContentFilter), alloc] };
    unsafe { msg_send![allocated, initWithDisplay: display, excludingWindows: none] }
}

fn new_configuration() -> Retained<AnyObject> {
    let configuration: Retained<AnyObject> =
        unsafe { msg_send![class!(SCStreamConfiguration), new] };
    let _: () = unsafe { msg_send![&*configuration, setCapturesAudio: Bool::YES] };
    let _: () = unsafe { msg_send![&*configuration, setExcludesCurrentProcessAudio: Bool::YES] };
    let _: () = unsafe { msg_send![&*configuration, setSampleRate: SAMPLE_RATE] };
    let _: () = unsafe { msg_send![&*configuration, setChannelCount: CHANNEL_COUNT] };
    let _: () = unsafe { msg_send![&*configuration, setWidth: TINY_FRAME] };
    let _: () = unsafe { msg_send![&*configuration, setHeight: TINY_FRAME] };
    configuration
}

fn new_stream(filter: &AnyObject, configuration: &AnyObject) -> Retained<AnyObject> {
    let allocated: Allocated<AnyObject> = unsafe { msg_send![class!(SCStream), alloc] };
    let no_delegate: *mut AnyObject = ptr::null_mut();
    unsafe {
        msg_send![allocated, initWithFilter: filter, configuration: configuration, delegate: no_delegate]
    }
}

fn new_output(on_audio: OnAudio) -> Retained<SystemAudioOutput> {
    let this = SystemAudioOutput::alloc().set_ivars(OutputState { on_audio });
    unsafe { msg_send![super(this), init] }
}

fn attach_output(
    stream: &AnyObject,
    output: &SystemAudioOutput,
    queue: &AnyObject,
) -> Result<(), SystemFault> {
    let mut error: *mut AnyObject = ptr::null_mut();
    let did_add: Bool = unsafe {
        msg_send![stream, addStreamOutput: output, type: OUTPUT_TYPE_AUDIO, sampleHandlerQueue: queue, error: &mut error]
    };
    if did_add.as_bool() {
        return Ok(());
    }
    Err(match error.is_null() {
        true => SystemFault::Failed("the audio output was not accepted".to_string()),
        false => fault_of(error),
    })
}

fn begin_capture(stream: &AnyObject) -> Result<(), SystemFault> {
    let (sender, receiver) = mpsc::sync_channel::<Option<SystemFault>>(1);
    let handler = RcBlock::new(move |error: *mut AnyObject| {
        let fault = (!error.is_null()).then(|| fault_of(error));
        let _ = sender.try_send(fault);
    });
    let _: () = unsafe { msg_send![stream, startCaptureWithCompletionHandler: &*handler] };
    match receiver.recv_timeout(ANSWER_WAIT) {
        Ok(None) => Ok(()),
        Ok(Some(fault)) => Err(fault),
        Err(_) => Err(SystemFault::Failed(
            "macOS did not start the call audio in time".to_string(),
        )),
    }
}

pub(crate) fn is_available() -> bool {
    load_framework()
}

pub(crate) fn start_system(
    on_audio: impl Fn(&[f32]) + Send + Sync + 'static,
) -> Result<SystemStream, SystemFault> {
    if !load_framework() {
        return Err(SystemFault::NotAvailable);
    }
    autoreleasepool(|_| {
        let display = first_display()?;
        let filter = new_filter(&display);
        let configuration = new_configuration();
        let stream = new_stream(&filter, &configuration);
        let output = new_output(Box::new(on_audio));
        let queue: Retained<AnyObject> =
            unsafe { Retained::from_raw(dispatch_queue_create(QUEUE_LABEL.as_ptr(), ptr::null())) }
                .ok_or_else(|| {
                    SystemFault::Failed("no dispatch queue for call audio".to_string())
                })?;
        attach_output(&stream, &output, &queue)?;
        begin_capture(&stream)?;
        Ok(SystemStream {
            stream,
            _output: output,
            _queue: queue,
        })
    })
}

impl Drop for SystemStream {
    fn drop(&mut self) {
        let (sender, receiver) = mpsc::sync_channel::<()>(1);
        let handler = RcBlock::new(move |_error: *mut AnyObject| {
            let _ = sender.try_send(());
        });
        let _: () =
            unsafe { msg_send![&*self.stream, stopCaptureWithCompletionHandler: &*handler] };
        let _ = receiver.recv_timeout(STOP_WAIT);
    }
}

#[cfg(test)]
mod tests {
    use super::{is_available, new_output, samples_of, OUTPUT_TYPE_AUDIO};
    use objc2::runtime::{AnyObject, AnyProtocol};
    use objc2::{msg_send, sel};
    use std::ffi::c_void;
    use std::ptr;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    #[test]
    fn a_null_sample_buffer_yields_nothing() {
        assert_eq!(samples_of(ptr::null()), None);
    }

    #[test]
    fn the_framework_check_answers_without_prompting() {
        let _ = is_available();
    }

    #[test]
    fn the_output_object_registers_and_conforms_to_the_stream_output_protocol() {
        if !is_available() {
            return;
        }
        let output = new_output(Box::new(|_| {}));
        let protocol = AnyProtocol::get(c"SCStreamOutput").expect("protocol is loaded");
        let does_conform: bool = unsafe { msg_send![&*output, conformsToProtocol: protocol] };
        assert!(does_conform);
        let does_answer: bool = unsafe {
            msg_send![
                &*output,
                respondsToSelector: sel!(stream:didOutputSampleBuffer:ofType:)
            ]
        };
        assert!(does_answer);
    }

    #[test]
    fn an_audio_callback_with_no_buffer_calls_nothing() {
        if !is_available() {
            return;
        }
        let calls = Arc::new(AtomicUsize::new(0));
        let seen = Arc::clone(&calls);
        let output = new_output(Box::new(move |_| {
            seen.fetch_add(1, Ordering::SeqCst);
        }));
        let no_stream: *mut AnyObject = ptr::null_mut();
        let no_buffer: *const c_void = ptr::null();
        let _: () = unsafe {
            msg_send![&*output, stream: no_stream, didOutputSampleBuffer: no_buffer, ofType: OUTPUT_TYPE_AUDIO]
        };
        assert_eq!(calls.load(Ordering::SeqCst), 0);
    }
}
