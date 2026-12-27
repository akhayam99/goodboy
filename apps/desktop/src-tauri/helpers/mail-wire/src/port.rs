use std::ffi::{c_char, c_int, c_void, CString};
use std::mem::{size_of, zeroed};
use std::time::Duration;

use crate::message::MAX_BYTES;

type Port = u32;
type Kern = c_int;

const NONE: Port = 0;
const RECEIVE_RIGHT: u32 = 1;
const COPY_SEND: u32 = 19;
const MAKE_SEND: u32 = 20;
const MAKE_SEND_ONCE: u32 = 21;
const MOVE_SEND_ONCE: u32 = 18;
const COMPLEX: u32 = 0x8000_0000;
const OOL: u32 = 1;
const VIRTUAL_COPY: u32 = 1;
const SEND: c_int = 1;
const RECEIVE: c_int = 2;
const SEND_TIMEOUT: c_int = 0x10;
const RECEIVE_TIMEOUT: c_int = 0x100;
const AUDIT_TRAILER: c_int = 3 << 24;
const TIMED_OUT: Kern = 0x1000_4003;
const DEAD_NAME: u32 = 1 << (4 + 16);
const TOKEN_TRAILER_BYTES: u32 = 52;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(C)]
pub struct Token(pub [u32; 8]);

impl Token {
    pub fn pid(&self) -> i32 {
        self.0[5] as i32
    }
}

#[repr(C)]
struct Header {
    bits: u32,
    size: u32,
    remote: Port,
    local: Port,
    voucher: Port,
    id: i32,
}

#[repr(C, packed(4))]
struct Memory {
    address: *mut c_void,
    flags: u32,
    size: u32,
}

#[repr(C)]
struct Sent {
    header: Header,
    count: u32,
    memory: Memory,
}

#[repr(C)]
struct Trailer {
    kind: u32,
    size: u32,
    sequence: u32,
    sender: [u32; 2],
    token: Token,
}

#[repr(C)]
struct Received {
    sent: Sent,
    trailer: Trailer,
    room: [u8; 64],
}

extern "C" {
    static mach_task_self_: Port;
    static bootstrap_port: Port;
    fn mach_msg(
        message: *mut Header,
        option: c_int,
        send_size: u32,
        receive_limit: u32,
        receive_name: Port,
        timeout: u32,
        notify: Port,
    ) -> Kern;
    fn mach_msg_destroy(message: *mut Header);
    fn mach_port_allocate(task: Port, right: u32, name: *mut Port) -> Kern;
    fn mach_port_mod_refs(task: Port, name: Port, right: u32, delta: c_int) -> Kern;
    fn mach_port_deallocate(task: Port, name: Port) -> Kern;
    fn mach_port_type(task: Port, name: Port, kind: *mut u32) -> Kern;
    fn vm_deallocate(task: Port, address: usize, size: usize) -> Kern;
    fn bootstrap_check_in(bootstrap: Port, name: *const c_char, port: *mut Port) -> Kern;
    fn bootstrap_look_up(bootstrap: Port, name: *const c_char, port: *mut Port) -> Kern;
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PortError {
    TimedOut,
    TooLong,
    Kernel(i32),
    BadShape,
    Stranger,
}

fn done(status: Kern) -> Result<(), PortError> {
    match status {
        0 => Ok(()),
        TIMED_OUT => Err(PortError::TimedOut),
        other => Err(PortError::Kernel(other)),
    }
}

fn millis(limit: Duration) -> u32 {
    u32::try_from(limit.as_millis()).unwrap_or(u32::MAX).max(1)
}

#[derive(Debug)]
pub struct Outbox(Port, u32);

unsafe impl Send for Outbox {}
unsafe impl Sync for Outbox {}

impl Outbox {
    pub fn find(name: &str) -> Result<Self, PortError> {
        let name = CString::new(name).map_err(|_| PortError::BadShape)?;
        let mut port = NONE;
        done(unsafe { bootstrap_look_up(bootstrap_port, name.as_ptr(), &raw mut port) })?;
        Ok(Self(port, COPY_SEND))
    }

    pub fn is_dead(&self) -> bool {
        let mut kind = 0;
        let status = unsafe { mach_port_type(mach_task_self_, self.0, &raw mut kind) };
        status != 0 || kind & DEAD_NAME != 0
    }

    pub fn send(
        &mut self,
        bytes: &[u8],
        answer_to: Option<&Inbox>,
        limit: Duration,
    ) -> Result<(), PortError> {
        self.post(
            bytes,
            answer_to.map(|inbox| (inbox.0, MAKE_SEND_ONCE)),
            limit,
        )
    }

    pub fn introduce(
        &mut self,
        bytes: &[u8],
        inbox: &Inbox,
        limit: Duration,
    ) -> Result<(), PortError> {
        self.post(bytes, Some((inbox.0, MAKE_SEND)), limit)
    }

    fn post(
        &mut self,
        bytes: &[u8],
        local: Option<(Port, u32)>,
        limit: Duration,
    ) -> Result<(), PortError> {
        if bytes.len() > MAX_BYTES {
            return Err(PortError::TooLong);
        }
        let (port, how) = local.unwrap_or((NONE, 0));
        let mut message = Sent {
            header: Header {
                bits: self.1 | (how << 8) | COMPLEX,
                size: size_of::<Sent>() as u32,
                remote: self.0,
                local: port,
                voucher: NONE,
                id: 0,
            },
            count: 1,
            memory: Memory {
                address: bytes.as_ptr().cast_mut().cast(),
                flags: (VIRTUAL_COPY << 8) | (OOL << 24),
                size: bytes.len() as u32,
            },
        };
        let status = unsafe {
            mach_msg(
                &raw mut message.header,
                SEND | SEND_TIMEOUT,
                size_of::<Sent>() as u32,
                0,
                NONE,
                millis(limit),
                NONE,
            )
        };
        if status == 0 && self.1 == MOVE_SEND_ONCE {
            self.0 = NONE;
        }
        done(status)
    }
}

impl Drop for Outbox {
    fn drop(&mut self) {
        if self.0 != NONE {
            unsafe { mach_port_deallocate(mach_task_self_, self.0) };
        }
    }
}

#[derive(Debug)]
pub struct Letter {
    pub token: Token,
    pub bytes: Vec<u8>,
    pub answer_to: Option<Outbox>,
}

#[derive(Debug)]
pub struct Inbox(Port);

unsafe impl Send for Inbox {}
unsafe impl Sync for Inbox {}

impl Inbox {
    pub fn private() -> Result<Self, PortError> {
        let mut port = NONE;
        done(unsafe { mach_port_allocate(mach_task_self_, RECEIVE_RIGHT, &raw mut port) })?;
        Ok(Self(port))
    }

    pub fn named(name: &str) -> Result<Self, PortError> {
        let name = CString::new(name).map_err(|_| PortError::BadShape)?;
        let mut port = NONE;
        done(unsafe { bootstrap_check_in(bootstrap_port, name.as_ptr(), &raw mut port) })?;
        Ok(Self(port))
    }

    pub fn receive(&self, limit: Duration) -> Result<Letter, PortError> {
        self.receive_from(limit, MAX_BYTES, |_| true)
    }

    pub fn receive_from(
        &self,
        limit: Duration,
        most: usize,
        is_known: impl FnOnce(&Token) -> bool,
    ) -> Result<Letter, PortError> {
        let mut message: Received = unsafe { zeroed() };
        let status = unsafe {
            mach_msg(
                (&raw mut message).cast(),
                RECEIVE | RECEIVE_TIMEOUT | AUDIT_TRAILER,
                0,
                size_of::<Received>() as u32,
                self.0,
                millis(limit),
                NONE,
            )
        };
        done(status)?;
        read(message, most, is_known)
    }
}

fn read(
    mut message: Received,
    most: usize,
    is_known: impl FnOnce(&Token) -> bool,
) -> Result<Letter, PortError> {
    let header = &message.sent.header;
    let memory = &message.sent.memory;
    let (flags, length, address) = (memory.flags, memory.size, memory.address);
    let is_ours = header.bits & COMPLEX != 0
        && header.size as usize == size_of::<Sent>()
        && message.sent.count == 1
        && flags >> 24 == OOL
        && length as usize <= most
        && message.trailer.size >= TOKEN_TRAILER_BYTES;
    if !is_ours {
        unsafe { mach_msg_destroy((&raw mut message).cast()) };
        return Err(PortError::BadShape);
    }
    if !is_known(&message.trailer.token) {
        unsafe { mach_msg_destroy((&raw mut message).cast()) };
        return Err(PortError::Stranger);
    }
    let bytes = match length {
        0 => Vec::new(),
        _ => unsafe { std::slice::from_raw_parts(address.cast::<u8>(), length as usize) }.to_vec(),
    };
    if length > 0 {
        unsafe { vm_deallocate(mach_task_self_, address as usize, length as usize) };
    }
    let answer_to = match (header.remote, header.bits & 0x1f) {
        (NONE, _) => None,
        (port, MOVE_SEND_ONCE) => Some(Outbox(port, MOVE_SEND_ONCE)),
        (port, _) => Some(Outbox(port, COPY_SEND)),
    };
    Ok(Letter {
        token: message.trailer.token,
        bytes,
        answer_to,
    })
}

impl Drop for Inbox {
    fn drop(&mut self) {
        unsafe {
            mach_port_mod_refs(mach_task_self_, self.0, RECEIVE_RIGHT, -1);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rule::line_name;

    const SOON: Duration = Duration::from_millis(500);

    fn fresh_name() -> String {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap();
        line_name(now.as_nanos() ^ (u128::from(std::process::id()) << 90))
    }

    #[test]
    fn a_message_finds_the_name_and_its_answer_comes_back() {
        let name = fresh_name();
        let door = Inbox::named(&name).unwrap();
        let mut out = Outbox::find(&name).unwrap();
        let back = Inbox::private().unwrap();
        let long = vec![7u8; 5_000_000];
        out.send(&long, Some(&back), SOON).unwrap();
        let letter = door.receive(SOON).unwrap();
        assert_eq!(letter.bytes, long);
        assert_eq!(letter.token.pid(), std::process::id() as i32);
        letter.answer_to.unwrap().send(b"ok", None, SOON).unwrap();
        assert_eq!(back.receive(SOON).unwrap().bytes, b"ok");
    }

    #[test]
    fn nothing_in_the_inbox_ends_in_time_and_an_unknown_name_is_an_error() {
        let inbox = Inbox::private().unwrap();
        let started = std::time::Instant::now();
        assert_eq!(
            inbox.receive(Duration::from_millis(80)).unwrap_err(),
            PortError::TimedOut
        );
        assert!(started.elapsed() < SOON);
        assert!(Outbox::find(&fresh_name()).is_err());
    }

    #[test]
    fn a_stranger_or_a_message_too_long_is_dropped_before_it_is_read() {
        let name = fresh_name();
        let door = Inbox::named(&name).unwrap();
        let mut out = Outbox::find(&name).unwrap();
        out.send(b"hello", None, SOON).unwrap();
        let refused = door.receive_from(SOON, 1_024, |_| false);
        assert_eq!(refused.unwrap_err(), PortError::Stranger);
        out.send(&[7; 2_000], None, SOON).unwrap();
        let long = door.receive_from(SOON, 1_024, |_| panic!("asked about a long message"));
        assert_eq!(long.unwrap_err(), PortError::BadShape);
        out.send(b"hello", None, SOON).unwrap();
        assert!(door.receive_from(SOON, 1_024, |_| true).is_ok());
    }

    #[test]
    fn a_door_that_closes_is_seen_from_the_other_side() {
        let name = fresh_name();
        let door = Inbox::named(&name).unwrap();
        let out = Outbox::find(&name).unwrap();
        assert!(!out.is_dead());
        drop(door);
        assert!(out.is_dead());
    }

    #[test]
    fn an_introduction_leaves_a_port_that_can_be_used_twice() {
        let name = fresh_name();
        let door = Inbox::named(&name).unwrap();
        let mine = Inbox::private().unwrap();
        Outbox::find(&name)
            .unwrap()
            .introduce(b"hello", &mine, SOON)
            .unwrap();
        let mut known = door.receive(SOON).unwrap().answer_to.unwrap();
        for text in [&b"one"[..], b"two"] {
            known.send(text, None, SOON).unwrap();
            assert_eq!(mine.receive(SOON).unwrap().bytes, text);
        }
    }
}
