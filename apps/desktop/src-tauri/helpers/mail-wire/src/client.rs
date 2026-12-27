use std::time::{Duration, Instant};

use crate::caller::is_sent_by;
use crate::message::{decode, encode, Answer, Hello, Reply, Request, Verb, MAX_BYTES, PROTOCOL};
use crate::port::{Inbox, Outbox, PortError, Token};
use crate::rule::line_name;

const HELLO_WAIT: Duration = Duration::from_secs(15);
const LOOK: Duration = Duration::from_millis(200);
const SEND: Duration = Duration::from_secs(5);
const HELLO_BYTES: usize = 1_024;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LineError {
    NotStarted,
    NoHello,
    OtherVersion,
    TimedOut,
    Gone,
}

pub struct Line {
    _door: Inbox,
    out: Outbox,
    helper: Started,
    rule: String,
}

fn secret() -> u128 {
    let mut bytes = [0u8; 16];
    unsafe { libc::arc4random_buf(bytes.as_mut_ptr().cast(), bytes.len()) };
    u128::from_ne_bytes(bytes)
}

struct Started {
    pid: i32,
    born: Option<(u64, u64)>,
}

fn birth_of(pid: i32) -> Option<(u64, u64)> {
    let mut found: libc::proc_bsdinfo = unsafe { std::mem::zeroed() };
    let size = size_of::<libc::proc_bsdinfo>() as i32;
    let read = unsafe {
        libc::proc_pidinfo(
            pid,
            libc::PROC_PIDTBSDINFO,
            0,
            (&raw mut found).cast(),
            size,
        )
    };
    (read == size).then_some((found.pbi_start_tvsec, found.pbi_start_tvusec))
}

impl Started {
    fn new(pid: i32) -> Self {
        Self {
            pid,
            born: birth_of(pid),
        }
    }

    fn end(&self) {
        let is_the_same = self.born.is_some() && birth_of(self.pid) == self.born;
        if self.pid > 1 && is_the_same {
            unsafe { libc::kill(self.pid, libc::SIGKILL) };
        }
    }
}

fn is_running(pid: i32) -> bool {
    pid > 1 && unsafe { libc::kill(pid, 0) == 0 }
}

fn hello_from(door: &Inbox, pid: i32, rule: &str) -> Result<Outbox, LineError> {
    let is_ours = |token: &Token| token.pid() == pid && is_sent_by(token, rule);
    let deadline = Instant::now() + HELLO_WAIT;
    while Instant::now() < deadline {
        let letter = match door.receive_from(LOOK, HELLO_BYTES, is_ours) {
            Ok(letter) => letter,
            Err(PortError::TimedOut) if !is_running(pid) => return Err(LineError::NoHello),
            Err(_) => continue,
        };
        decode::<Hello>(&letter.bytes).map_err(|_| LineError::OtherVersion)?;
        return letter.answer_to.ok_or(LineError::NoHello);
    }
    Err(LineError::NoHello)
}

impl Line {
    pub fn open(rule: &str, start: impl FnOnce(&str) -> Option<i32>) -> Result<Self, LineError> {
        let name = line_name(secret());
        let door = Inbox::named(&name).map_err(|_| LineError::NotStarted)?;
        let helper = Started::new(start(&name).ok_or(LineError::NotStarted)?);
        match hello_from(&door, helper.pid, rule) {
            Ok(out) => Ok(Self {
                _door: door,
                out,
                helper,
                rule: rule.to_string(),
            }),
            Err(error) => {
                helper.end();
                Err(error)
            }
        }
    }

    pub fn pid(&self) -> i32 {
        self.helper.pid
    }

    pub fn is_gone(&self) -> bool {
        self.out.is_dead() || !is_running(self.helper.pid)
    }

    pub fn ask(
        &mut self,
        verb: Verb,
        args: &[String],
        limit: Duration,
    ) -> Result<Answer, LineError> {
        let request = Request {
            protocol: PROTOCOL,
            verb,
            args: args.to_vec(),
        };
        let bytes = encode(&request).map_err(|_| LineError::Gone)?;
        let back = Inbox::private().map_err(|_| LineError::Gone)?;
        self.out
            .send(&bytes, Some(&back), SEND)
            .map_err(|_| LineError::Gone)?;
        let pid = self.helper.pid;
        let rule = self.rule.clone();
        let is_theirs = |token: &Token| token.pid() == pid && is_sent_by(token, &rule);
        let deadline = Instant::now() + limit;
        while Instant::now() < deadline {
            let letter = match back.receive_from(LOOK, MAX_BYTES, is_theirs) {
                Ok(letter) => letter,
                Err(PortError::TimedOut) if self.is_gone() => return Err(LineError::Gone),
                Err(PortError::TimedOut) => continue,
                Err(_) => return Err(LineError::Gone),
            };
            let reply: Reply = decode(&letter.bytes).map_err(|_| LineError::OtherVersion)?;
            return Ok(reply.answer);
        }
        Err(LineError::TimedOut)
    }

    pub fn end(self) {
        self.helper.end();
    }
}
