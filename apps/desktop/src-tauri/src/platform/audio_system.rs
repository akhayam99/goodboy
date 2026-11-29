use std::ffi::{c_char, c_void, CStr, CString};
use std::mem::size_of;
use std::ptr;
use std::slice;

use block2::{Block, RcBlock};
use objc2::msg_send;
use objc2::rc::{autoreleasepool, Allocated, Retained};
use objc2::runtime::{AnyClass, AnyObject, Bool};

const fn code(tag: &[u8; 4]) -> u32 {
    u32::from_be_bytes(*tag)
}

const SYSTEM_OBJECT: u32 = 1;
const SCOPE_GLOBAL: u32 = code(b"glob");
const ELEMENT_MAIN: u32 = 0;
const DEFAULT_OUTPUT_DEVICE: u32 = code(b"dOut");
const DEVICE_UID: u32 = code(b"uid ");
const DEVICE_RUNS_SOMEWHERE: u32 = code(b"gone");
const DEVICE_SAMPLE_RATE: u32 = code(b"nsrt");
const PID_TO_PROCESS_OBJECT: u32 = code(b"id2p");
const TAP_FORMAT: u32 = code(b"tfmt");
const NO_OBJECT: u32 = 0;
const QUEUE_LABEL: &CStr = c"goodboy.meeting.call-audio";
const TAP_NAME: &str = "Goodboy meeting call audio";
const SAMPLE_BYTES: usize = size_of::<f32>();

#[repr(C)]
struct PropertyAddress {
    selector: u32,
    scope: u32,
    element: u32,
}

#[repr(C)]
#[derive(Default)]
struct StreamDescription {
    sample_rate: f64,
    format_id: u32,
    format_flags: u32,
    bytes_per_packet: u32,
    frames_per_packet: u32,
    bytes_per_frame: u32,
    channels_per_frame: u32,
    bits_per_channel: u32,
    reserved: u32,
}

#[repr(C)]
struct AudioBuffer {
    channels: u32,
    byte_size: u32,
    data: *mut c_void,
}

#[repr(C)]
struct AudioBufferList {
    count: u32,
    first: AudioBuffer,
}

type CreateTap = unsafe extern "C" fn(*mut AnyObject, *mut u32) -> i32;
type DestroyTap = unsafe extern "C" fn(u32) -> i32;
type IoBlock =
    RcBlock<dyn Fn(*const c_void, *const c_void, *const c_void, *mut c_void, *const c_void)>;

#[link(name = "CoreAudio", kind = "framework")]
extern "C" {
    fn AudioObjectGetPropertyData(
        object: u32,
        address: *const PropertyAddress,
        qualifier_size: u32,
        qualifier: *const c_void,
        size: *mut u32,
        data: *mut c_void,
    ) -> i32;
    fn AudioHardwareCreateAggregateDevice(description: *const AnyObject, device: *mut u32) -> i32;
    fn AudioHardwareDestroyAggregateDevice(device: u32) -> i32;
    fn AudioDeviceCreateIOProcIDWithBlock(
        proc_id: *mut *mut c_void,
        device: u32,
        queue: *mut AnyObject,
        block: &Block<
            dyn Fn(*const c_void, *const c_void, *const c_void, *mut c_void, *const c_void),
        >,
    ) -> i32;
    fn AudioDeviceDestroyIOProcID(device: u32, proc_id: *mut c_void) -> i32;
    fn AudioDeviceStart(device: u32, proc_id: *mut c_void) -> i32;
    fn AudioDeviceStop(device: u32, proc_id: *mut c_void) -> i32;
}

extern "C" {
    fn dispatch_queue_create(label: *const c_char, attributes: *const c_void) -> *mut AnyObject;
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum SystemFault {
    NotAvailable,
    Failed(String),
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct OutputSignature {
    device: u32,
    sample_rate: f64,
}

pub(crate) struct SystemStream {
    tap: u32,
    device: u32,
    proc_id: *mut c_void,
    is_started: bool,
    destroy_tap: DestroyTap,
    block: Option<IoBlock>,
    queue: Option<Retained<AnyObject>>,
    description: Option<Retained<AnyObject>>,
}

unsafe impl Send for SystemStream {}

fn symbol(name: &CStr) -> *mut c_void {
    unsafe { libc::dlsym(libc::RTLD_DEFAULT, name.as_ptr()) }
}

fn tap_functions() -> Option<(CreateTap, DestroyTap)> {
    let create = symbol(c"AudioHardwareCreateProcessTap");
    let destroy = symbol(c"AudioHardwareDestroyProcessTap");
    if create.is_null() || destroy.is_null() {
        return None;
    }
    Some(unsafe {
        (
            std::mem::transmute::<*mut c_void, CreateTap>(create),
            std::mem::transmute::<*mut c_void, DestroyTap>(destroy),
        )
    })
}

fn read_value<T>(object: u32, selector: u32, initial: T) -> Option<T> {
    let address = PropertyAddress {
        selector,
        scope: SCOPE_GLOBAL,
        element: ELEMENT_MAIN,
    };
    let mut value = initial;
    let mut size = size_of::<T>() as u32;
    let status = unsafe {
        AudioObjectGetPropertyData(
            object,
            &address,
            0,
            ptr::null(),
            &mut size,
            ptr::from_mut(&mut value).cast::<c_void>(),
        )
    };
    (status == 0).then_some(value)
}

fn default_output_device() -> Option<u32> {
    read_value(SYSTEM_OBJECT, DEFAULT_OUTPUT_DEVICE, NO_OBJECT)
        .filter(|device| *device != NO_OBJECT)
}

fn default_output_uid(device: u32) -> Option<Retained<AnyObject>> {
    let uid: *mut AnyObject = read_value(device, DEVICE_UID, ptr::null_mut())?;
    unsafe { Retained::from_raw(uid) }
}

fn own_process_object() -> Option<u32> {
    let pid = std::process::id() as i32;
    let address = PropertyAddress {
        selector: PID_TO_PROCESS_OBJECT,
        scope: SCOPE_GLOBAL,
        element: ELEMENT_MAIN,
    };
    let mut object = NO_OBJECT;
    let mut size = size_of::<u32>() as u32;
    let status = unsafe {
        AudioObjectGetPropertyData(
            SYSTEM_OBJECT,
            &address,
            size_of::<i32>() as u32,
            ptr::from_ref(&pid).cast::<c_void>(),
            &mut size,
            ptr::from_mut(&mut object).cast::<c_void>(),
        )
    };
    (status == 0 && object != NO_OBJECT).then_some(object)
}

fn ns_string(text: &str) -> Option<Retained<AnyObject>> {
    let c_text = CString::new(text).ok()?;
    unsafe { msg_send![objc2::class!(NSString), stringWithUTF8String: c_text.as_ptr()] }
}

fn ns_bool(is_on: bool) -> Option<Retained<AnyObject>> {
    unsafe { msg_send![objc2::class!(NSNumber), numberWithBool: Bool::new(is_on)] }
}

fn ns_unsigned(value: u32) -> Option<Retained<AnyObject>> {
    unsafe { msg_send![objc2::class!(NSNumber), numberWithUnsignedInt: value] }
}

fn ns_array(items: &[Retained<AnyObject>]) -> Retained<AnyObject> {
    let array: Retained<AnyObject> = unsafe { msg_send![objc2::class!(NSMutableArray), array] };
    for item in items {
        let _: () = unsafe { msg_send![&*array, addObject: &**item] };
    }
    array
}

fn ns_dictionary(pairs: Vec<(&str, Retained<AnyObject>)>) -> Option<Retained<AnyObject>> {
    let dictionary: Retained<AnyObject> =
        unsafe { msg_send![objc2::class!(NSMutableDictionary), dictionary] };
    for (key, value) in pairs {
        let key = ns_string(key)?;
        let _: () = unsafe { msg_send![&*dictionary, setObject: &*value, forKey: &*key] };
    }
    Some(dictionary)
}

fn fresh_uuid_string() -> Option<Retained<AnyObject>> {
    let uuid: Retained<AnyObject> = unsafe { msg_send![objc2::class!(NSUUID), UUID] };
    unsafe { msg_send![&*uuid, UUIDString] }
}

fn new_description(excluded: &[u32]) -> Option<Retained<AnyObject>> {
    let class = AnyClass::get(c"CATapDescription")?;
    let objects: Vec<Retained<AnyObject>> = excluded
        .iter()
        .filter_map(|process| ns_unsigned(*process))
        .collect();
    let list = ns_array(&objects);
    let allocated: Allocated<AnyObject> = unsafe { msg_send![class, alloc] };
    let description: Option<Retained<AnyObject>> =
        unsafe { msg_send![allocated, initMonoGlobalTapButExcludeProcesses: &*list] };
    let description = description?;
    let name = ns_string(TAP_NAME)?;
    let _: () = unsafe { msg_send![&*description, setPrivate: Bool::YES] };
    let _: () = unsafe { msg_send![&*description, setName: &*name] };
    Some(description)
}

fn aggregate_description(
    tap_uid: Retained<AnyObject>,
    output_uid: Retained<AnyObject>,
) -> Option<Retained<AnyObject>> {
    let sub_device = ns_dictionary(vec![("uid", output_uid.clone())])?;
    let sub_tap = ns_dictionary(vec![("uid", tap_uid), ("drift", ns_bool(true)?)])?;
    ns_dictionary(vec![
        ("name", ns_string(TAP_NAME)?),
        ("uid", fresh_uuid_string()?),
        ("master", output_uid),
        ("private", ns_bool(true)?),
        ("stacked", ns_bool(false)?),
        ("tapautostart", ns_bool(true)?),
        ("subdevices", ns_array(&[sub_device])),
        ("taps", ns_array(&[sub_tap])),
    ])
}

fn failed(step: &str, status: i32) -> SystemFault {
    SystemFault::Failed(format!(
        "call audio did not start ({step}, status {status})"
    ))
}

fn buffers_in<'a>(list: *const AudioBufferList) -> Vec<(usize, &'a [f32])> {
    if list.is_null() {
        return Vec::new();
    }
    let count = unsafe { (*list).count } as usize;
    let first = unsafe { ptr::addr_of!((*list).first) };
    (0..count)
        .filter_map(|index| {
            let buffer = unsafe { &*first.add(index) };
            let samples = buffer.byte_size as usize / SAMPLE_BYTES;
            if buffer.data.is_null() || samples == 0 || buffer.channels == 0 {
                return None;
            }
            let data = unsafe { slice::from_raw_parts(buffer.data.cast::<f32>(), samples) };
            Some((buffer.channels as usize, data))
        })
        .collect()
}

pub(crate) fn is_available() -> bool {
    AnyClass::get(c"CATapDescription").is_some() && tap_functions().is_some()
}

pub(crate) fn output_signature() -> Option<OutputSignature> {
    let device = default_output_device()?;
    let sample_rate: f64 = read_value(device, DEVICE_SAMPLE_RATE, 0.0)?;
    Some(OutputSignature {
        device,
        sample_rate,
    })
}

pub(crate) fn is_output_running() -> bool {
    let Some(device) = default_output_device() else {
        return false;
    };
    read_value(device, DEVICE_RUNS_SOMEWHERE, 0_u32).is_some_and(|running| running != 0)
}

pub(crate) fn start_system(
    on_audio: impl Fn(&[(usize, &[f32])], f64) + Send + Sync + 'static,
) -> Result<SystemStream, SystemFault> {
    let Some((create_tap, destroy_tap)) = tap_functions() else {
        return Err(SystemFault::NotAvailable);
    };
    if AnyClass::get(c"CATapDescription").is_none() {
        return Err(SystemFault::NotAvailable);
    }
    autoreleasepool(|_| {
        let mut stream = SystemStream {
            tap: NO_OBJECT,
            device: NO_OBJECT,
            proc_id: ptr::null_mut(),
            is_started: false,
            destroy_tap,
            block: None,
            queue: None,
            description: None,
        };
        let output = default_output_device()
            .and_then(default_output_uid)
            .ok_or_else(|| SystemFault::Failed("no sound output to listen to".to_string()))?;
        let excluded: Vec<u32> = own_process_object().into_iter().collect();
        let description = new_description(&excluded).ok_or_else(|| {
            SystemFault::Failed("the call audio tap was not accepted".to_string())
        })?;
        let status =
            unsafe { create_tap(Retained::as_ptr(&description).cast_mut(), &mut stream.tap) };
        stream.description = Some(description.clone());
        if status != 0 {
            stream.tap = NO_OBJECT;
            return Err(failed("tap", status));
        }
        let format = read_value(stream.tap, TAP_FORMAT, StreamDescription::default())
            .ok_or_else(|| SystemFault::Failed("the call audio format is unknown".to_string()))?;
        if format.sample_rate <= 0.0 {
            return Err(SystemFault::Failed(
                "the call audio format is unknown".to_string(),
            ));
        }
        let tap_uid: Option<Retained<AnyObject>> = unsafe { msg_send![&*description, UUID] };
        let tap_uid: Option<Retained<AnyObject>> = match tap_uid {
            Some(uuid) => unsafe { msg_send![&*uuid, UUIDString] },
            None => None,
        };
        let aggregate = tap_uid
            .and_then(|uid| aggregate_description(uid, output))
            .ok_or_else(|| {
                SystemFault::Failed("the call audio device was not described".to_string())
            })?;
        let status = unsafe {
            AudioHardwareCreateAggregateDevice(Retained::as_ptr(&aggregate), &mut stream.device)
        };
        if status != 0 {
            stream.device = NO_OBJECT;
            return Err(failed("device", status));
        }
        let queue: Retained<AnyObject> =
            unsafe { Retained::from_raw(dispatch_queue_create(QUEUE_LABEL.as_ptr(), ptr::null())) }
                .ok_or_else(|| {
                    SystemFault::Failed("no dispatch queue for call audio".to_string())
                })?;
        let rate = format.sample_rate;
        let block: IoBlock = RcBlock::new(
            move |_now: *const c_void,
                  input: *const c_void,
                  _input_time: *const c_void,
                  _output: *mut c_void,
                  _output_time: *const c_void| {
                let buffers = buffers_in(input.cast::<AudioBufferList>());
                if !buffers.is_empty() {
                    on_audio(&buffers, rate);
                }
            },
        );
        let status = unsafe {
            AudioDeviceCreateIOProcIDWithBlock(
                &mut stream.proc_id,
                stream.device,
                Retained::as_ptr(&queue).cast_mut(),
                &block,
            )
        };
        stream.queue = Some(queue);
        stream.block = Some(block);
        if status != 0 {
            stream.proc_id = ptr::null_mut();
            return Err(failed("reader", status));
        }
        let status = unsafe { AudioDeviceStart(stream.device, stream.proc_id) };
        if status != 0 {
            return Err(failed("start", status));
        }
        stream.is_started = true;
        Ok(stream)
    })
}

impl Drop for SystemStream {
    fn drop(&mut self) {
        if self.is_started {
            unsafe { AudioDeviceStop(self.device, self.proc_id) };
        }
        if !self.proc_id.is_null() {
            unsafe { AudioDeviceDestroyIOProcID(self.device, self.proc_id) };
        }
        if self.device != NO_OBJECT {
            unsafe { AudioHardwareDestroyAggregateDevice(self.device) };
        }
        if self.tap != NO_OBJECT {
            unsafe { (self.destroy_tap)(self.tap) };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{
        buffers_in, code, is_available, is_output_running, ns_dictionary, ns_string,
        output_signature, AudioBuffer, AudioBufferList, TAP_FORMAT,
    };
    use std::ffi::c_void;
    use std::ptr;

    #[test]
    fn four_character_codes_match_core_audio() {
        assert_eq!(TAP_FORMAT, 0x7466_6d74);
        assert_eq!(code(b"glob"), 0x676c_6f62);
        assert_eq!(code(b"dOut"), 0x644f_7574);
    }

    #[test]
    fn a_null_buffer_list_yields_nothing() {
        assert!(buffers_in(ptr::null()).is_empty());
    }

    #[test]
    fn a_buffer_list_is_read_as_channel_and_samples() {
        let mut data = [0.5_f32, -0.5, 0.25, -0.25];
        let list = AudioBufferList {
            count: 1,
            first: AudioBuffer {
                channels: 2,
                byte_size: 16,
                data: data.as_mut_ptr().cast::<c_void>(),
            },
        };
        let buffers = buffers_in(&list);
        assert_eq!(buffers.len(), 1);
        assert_eq!(buffers[0].0, 2);
        assert_eq!(buffers[0].1, [0.5, -0.5, 0.25, -0.25]);
    }

    #[test]
    fn a_buffer_without_data_or_channels_is_skipped() {
        let list = AudioBufferList {
            count: 1,
            first: AudioBuffer {
                channels: 0,
                byte_size: 16,
                data: ptr::null_mut(),
            },
        };
        assert!(buffers_in(&list).is_empty());
    }

    #[test]
    fn the_availability_and_state_reads_answer_without_prompting() {
        let _ = is_available();
        let _ = is_output_running();
        let _ = output_signature();
    }

    #[test]
    fn a_dictionary_is_built_from_pairs() {
        let value = ns_string("harborline").expect("string");
        let dictionary = ns_dictionary(vec![("name", value)]);
        assert!(dictionary.is_some());
    }
}
