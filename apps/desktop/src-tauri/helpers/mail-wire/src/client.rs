use std::time::{Duration, Instant};

use crate::caller::is_sent_by;
use crate::message::{decode, encode, Answer, Hello, Reply, Request, Verb, PROTOCOL};
use crate::port::{Inbox, Outbox, PortError};
use crate::rule::line_name;

const HELLO_WAIT: Duration = Duration::from_secs(15);
const LOOK: Duration = Duration::from_millis(200);
const SEND: Duration = Duration::from_secs(5);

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
    pid: i32,
    rule: String,
}

fn secret() -> u128 {
    let mut bytes = [0u8; 16];
    unsafe { libc::arc4random_buf(bytes.as_mut_ptr().cast(), bytes.len()) };
    u128::from_ne_bytes(bytes)
}

fn is_running(pid: i32) -> bool {
    pid > 1 && unsafe { libc::kill(pid, 0) == 0 }
}

impl Line {
    pub fn open(rule: &str, start: impl FnOnce(&str) -> Option<i32>) -> Result<Self, LineError> {
        let name = line_name(secret());
        let door = Inbox::named(&name).map_err(|_| LineError::NotStarted)?;
        let pid = start(&name).ok_or(LineError::NotStarted)?;
        let deadline = Instant::now() + HELLO_WAIT;
        while Instant::now() < deadline {
            let letter = match door.receive(LOOK) {
                Ok(letter) => letter,
                Err(PortError::TimedOut) if is_running(pid) => continue,
                Err(PortError::TimedOut) => return Err(LineError::NoHello),
                Err(_) => continue,
            };
            let is_ours = letter.token.pid() == pid && is_sent_by(&letter.token, rule);
            let (true, Some(out)) = (is_ours, letter.answer_to) else {
                continue;
            };
            decode::<Hello>(&letter.bytes).map_err(|_| LineError::OtherVersion)?;
            return Ok(Self {
                _door: door,
                out,
                pid,
                rule: rule.to_string(),
            });
        }
        Err(LineError::NoHello)
    }

    pub fn pid(&self) -> i32 {
        self.pid
    }

    pub fn is_gone(&self) -> bool {
        self.out.is_dead() || !is_running(self.pid)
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
        let deadline = Instant::now() + limit;
        while Instant::now() < deadline {
            let letter = match back.receive(LOOK) {
                Ok(letter) => letter,
                Err(PortError::TimedOut) if self.is_gone() => return Err(LineError::Gone),
                Err(_) => continue,
            };
            let is_theirs = letter.token.pid() == self.pid && is_sent_by(&letter.token, &self.rule);
            if !is_theirs {
                return Err(LineError::Gone);
            }
            let reply: Reply = decode(&letter.bytes).map_err(|_| LineError::OtherVersion)?;
            return Ok(reply.answer);
        }
        Err(LineError::TimedOut)
    }

    pub fn end(self) {
        if self.pid > 1 {
            unsafe { libc::kill(self.pid, libc::SIGKILL) };
        }
    }
}
