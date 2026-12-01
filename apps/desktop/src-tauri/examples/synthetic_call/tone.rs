use std::ffi::c_void;
use std::mem::size_of;
use std::ptr;

const SYSTEM_OBJECT: u32 = 1;
const SCOPE_GLOBAL: u32 = u32::from_be_bytes(*b"glob");
const DEFAULT_INPUT_DEVICE: u32 = u32::from_be_bytes(*b"dIn ");
const DEFAULT_OUTPUT_DEVICE: u32 = u32::from_be_bytes(*b"dOut");
const NOMINAL_RATE: u32 = u32::from_be_bytes(*b"nsrt");
const AMPLITUDE: f32 = 0.03;
const FREQUENCY: f64 = 440.0;

#[repr(C)]
struct PropertyAddress {
    selector: u32,
    scope: u32,
    element: u32,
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
    buffers: [AudioBuffer; 1],
}

type IoProc = extern "C" fn(
    u32,
    *const c_void,
    *const AudioBufferList,
    *const c_void,
    *mut AudioBufferList,
    *const c_void,
    *mut c_void,
) -> i32;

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
    fn AudioDeviceCreateIOProcID(
        device: u32,
        proc_: IoProc,
        client: *mut c_void,
        out: *mut *mut c_void,
    ) -> i32;
    fn AudioDeviceStart(device: u32, proc_id: *mut c_void) -> i32;
    fn AudioDeviceStop(device: u32, proc_id: *mut c_void) -> i32;
    fn AudioDeviceDestroyIOProcID(device: u32, proc_id: *mut c_void) -> i32;
}

fn read<T>(object: u32, selector: u32, initial: T) -> Option<T> {
    let address = PropertyAddress {
        selector,
        scope: SCOPE_GLOBAL,
        element: 0,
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

struct ToneState {
    phase: f64,
    step: f64,
}

extern "C" fn listen(
    _device: u32,
    _now: *const c_void,
    _input: *const AudioBufferList,
    _input_time: *const c_void,
    _output: *mut AudioBufferList,
    _output_time: *const c_void,
    _client: *mut c_void,
) -> i32 {
    0
}

extern "C" fn play(
    _device: u32,
    _now: *const c_void,
    _input: *const AudioBufferList,
    _input_time: *const c_void,
    output: *mut AudioBufferList,
    _output_time: *const c_void,
    client: *mut c_void,
) -> i32 {
    let state = unsafe { &mut *client.cast::<ToneState>() };
    let list = unsafe { &mut *output };
    let first = ptr::from_mut(&mut list.buffers).cast::<AudioBuffer>();
    for index in 0..list.count as usize {
        let buffer = unsafe { &mut *first.add(index) };
        if buffer.data.is_null() {
            continue;
        }
        let channels = buffer.channels.max(1) as usize;
        let frames = buffer.byte_size as usize / (size_of::<f32>() * channels);
        let samples =
            unsafe { std::slice::from_raw_parts_mut(buffer.data.cast::<f32>(), frames * channels) };
        for frame in samples.chunks_mut(channels) {
            let value = (state.phase.sin() as f32) * AMPLITUDE;
            state.phase += state.step;
            frame.fill(value);
        }
    }
    0
}

pub struct Stream {
    device: u32,
    proc_id: *mut c_void,
    state: *mut ToneState,
    is_running: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Side {
    Input,
    Output,
}

impl Stream {
    pub fn open(side: Side) -> Option<Stream> {
        let selector = match side {
            Side::Input => DEFAULT_INPUT_DEVICE,
            Side::Output => DEFAULT_OUTPUT_DEVICE,
        };
        let device = read(SYSTEM_OBJECT, selector, 0_u32).filter(|id| *id != 0)?;
        let rate = read(device, NOMINAL_RATE, 48_000.0_f64).unwrap_or(48_000.0);
        let state = Box::into_raw(Box::new(ToneState {
            phase: 0.0,
            step: std::f64::consts::TAU * FREQUENCY / rate,
        }));
        let handler: IoProc = match side {
            Side::Input => listen,
            Side::Output => play,
        };
        let mut proc_id: *mut c_void = ptr::null_mut();
        let status = unsafe {
            AudioDeviceCreateIOProcID(device, handler, state.cast::<c_void>(), &mut proc_id)
        };
        if status != 0 {
            drop(unsafe { Box::from_raw(state) });
            return None;
        }
        Some(Stream {
            device,
            proc_id,
            state,
            is_running: false,
        })
    }

    pub fn start(&mut self) -> bool {
        if self.is_running {
            return true;
        }
        self.is_running = unsafe { AudioDeviceStart(self.device, self.proc_id) } == 0;
        self.is_running
    }

    pub fn stop(&mut self) {
        if self.is_running {
            unsafe { AudioDeviceStop(self.device, self.proc_id) };
            self.is_running = false;
        }
    }
}

impl Drop for Stream {
    fn drop(&mut self) {
        self.stop();
        unsafe {
            AudioDeviceDestroyIOProcID(self.device, self.proc_id);
            drop(Box::from_raw(self.state));
        }
    }
}
