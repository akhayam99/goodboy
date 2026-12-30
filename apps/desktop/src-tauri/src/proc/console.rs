use std::io::{self, Read};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc::{sync_channel, Receiver, SyncSender};
use std::sync::{Arc, Condvar, Mutex, Weak};
use std::thread;
use std::time::Duration;

use portable_pty::{ExitStatus, MasterPty};

use crate::proc::process_handle::ProcessHandle;
use crate::proc::pty::{CursorReply, MasterCell, MasterSlot, PtyInput, StartParams};
use crate::proc::tree::{adopt, AdoptParams, Ended, Tree};
use crate::util::lock_or_recover;

const CLOSE_BUDGET: Duration = Duration::from_secs(5);
const HEARD_AT_ONCE: usize = 16 * 1024;
const HEARD_AHEAD: usize = 64;
const CURSOR_QUESTION: &[u8] = b"\x1b[6n";
const CURSOR_AT_HOME: &[u8] = b"\x1b[1;1R";

pub(crate) struct ConsoleChild {
    pid: u32,
    process: Arc<ProcessHandle>,
    tree: Tree,
}

pub(crate) fn start(
    StartParams {
        slave,
        command,
        road,
    }: StartParams<'_>,
) -> io::Result<ConsoleChild> {
    let mut child = slave.spawn_command(command).map_err(io::Error::other)?;
    let held = ProcessHandle::of_console_child(child.as_ref()).and_then(|process| {
        let pid = child
            .process_id()
            .ok_or_else(|| io::Error::other("the program has no process id"))?;
        let tree = adopt(AdoptParams {
            leader: pid,
            process: &process,
            road,
        })?;
        Ok(ConsoleChild {
            pid,
            process: Arc::new(process),
            tree,
        })
    });
    if held.is_err() {
        let _ = child.kill();
    }
    held
}

impl ConsoleChild {
    pub(crate) fn process_id(&self) -> Option<u32> {
        Some(self.pid)
    }

    pub(crate) fn try_wait(&self) -> io::Result<Option<ExitStatus>> {
        if !self.process.has_ended() {
            return Ok(None);
        }
        self.wait().map(Some)
    }

    pub(crate) fn wait(&self) -> io::Result<ExitStatus> {
        self.process.wait_for_end()?;
        self.process.exit_code().map(ExitStatus::with_exit_code)
    }

    pub(crate) fn has_ended_within(&self, budget: Duration) -> bool {
        self.process.has_ended_within(budget)
    }

    pub(crate) fn close(&self) -> usize {
        self.tree.end(None).stopped.len()
    }
}

impl Drop for ConsoleChild {
    fn drop(&mut self) {
        match Ended::seen(&self.process) {
            Some(ended) => self.tree.sweep(&ended, None),
            None => self.tree.end(None),
        };
    }
}

#[derive(Default)]
struct Flag {
    is_up: Mutex<bool>,
    raised: Condvar,
}

impl Flag {
    fn raise(&self) {
        *lock_or_recover(&self.is_up) = true;
        self.raised.notify_all();
    }

    fn is_up_within(&self, budget: Duration) -> bool {
        let is_up = lock_or_recover(&self.is_up);
        let (is_up, _) = self
            .raised
            .wait_timeout_while(is_up, budget, |is_up| !*is_up)
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        *is_up
    }
}

#[derive(Default)]
struct Drain {
    is_over: Flag,
    taken: AtomicUsize,
    delivered: AtomicUsize,
}

impl Drain {
    fn counts(&self) -> (usize, usize) {
        (
            self.taken.load(Ordering::SeqCst),
            self.delivered.load(Ordering::SeqCst),
        )
    }

    fn is_over_once_still_for(&self, budget: Duration) -> bool {
        loop {
            let before = self.counts();
            if self.is_over.is_up_within(budget) {
                return true;
            }
            let (taken, delivered) = self.counts();
            let is_still = (taken, delivered) == before && taken == delivered;
            if is_still {
                return false;
            }
        }
    }
}

#[derive(Default)]
pub(crate) struct CursorQuestions {
    seen: usize,
}

impl CursorQuestions {
    pub(crate) fn count(&mut self, bytes: &[u8]) -> usize {
        bytes.iter().filter(|byte| self.ends_with(**byte)).count()
    }

    fn ends_with(&mut self, byte: u8) -> bool {
        if byte != CURSOR_QUESTION[self.seen] {
            self.seen = 0;
        }
        if byte == CURSOR_QUESTION[self.seen] {
            self.seen += 1;
        }
        if self.seen < CURSOR_QUESTION.len() {
            return false;
        }
        self.seen = 0;
        true
    }
}

enum Heard {
    Bytes(Vec<u8>),
    Over,
}

struct Listener {
    heard: Receiver<Heard>,
    rest: io::Cursor<Vec<u8>>,
    is_over: bool,
}

impl Read for Listener {
    fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
        loop {
            let count = self.rest.read(buffer)?;
            if count > 0 || self.is_over || buffer.is_empty() {
                return Ok(count);
            }
            match self.heard.recv() {
                Ok(Heard::Bytes(bytes)) => self.rest = io::Cursor::new(bytes),
                Ok(Heard::Over) | Err(_) => self.is_over = true,
            }
        }
    }
}

struct Pump {
    output: Box<dyn Read + Send>,
    heard: SyncSender<Heard>,
    drain: Arc<Drain>,
    answers: Option<PtyInput>,
}

impl Pump {
    fn run(mut self) {
        let mut questions = CursorQuestions::default();
        let mut buffer = vec![0_u8; HEARD_AT_ONCE];
        let mut is_heard = true;
        loop {
            let count = match self.output.read(&mut buffer) {
                Ok(0) => break,
                Ok(count) => count,
                Err(error) if error.kind() == io::ErrorKind::Interrupted => continue,
                Err(_) => break,
            };
            let bytes = &buffer[..count];
            if let Some(input) = self.answers.as_ref() {
                for _ in 0..questions.count(bytes) {
                    let _ = input.send(CURSOR_AT_HOME.to_vec());
                }
            }
            if is_heard {
                self.drain.taken.fetch_add(1, Ordering::SeqCst);
                is_heard = self.heard.send(Heard::Bytes(bytes.to_vec())).is_ok();
                self.drain.delivered.fetch_add(1, Ordering::SeqCst);
            }
        }
        self.drain.is_over.raise();
        let _ = self.heard.send(Heard::Over);
    }
}

pub(crate) fn close_apart(master: Option<Box<dyn MasterPty + Send>>) {
    let Some(master) = master else {
        return;
    };
    thread::spawn(move || drop(master));
}

struct Closing {
    process: Arc<ProcessHandle>,
    tree: Tree,
    master: Weak<MasterCell>,
    drain: Arc<Drain>,
    heard: SyncSender<Heard>,
}

impl Closing {
    fn run(self) {
        if let Err(error) = self.process.wait_for_end() {
            log::warn!("[pty] end_not_watched reason={error}");
            return;
        }
        if let Some(ended) = Ended::seen(&self.process) {
            self.tree.sweep(&ended, None);
        }
        if let Some(master) = self.master.upgrade() {
            close_apart(lock_or_recover(&master).take());
        }
        if self.drain.is_over_once_still_for(CLOSE_BUDGET) {
            return;
        }
        if self.tree.end_what_holds_its_console() {
            log::warn!("[pty] console_open_after_its_program step=end_the_tree");
            if self.drain.is_over_once_still_for(CLOSE_BUDGET) {
                return;
            }
        }
        log::warn!("[pty] console_open_after_its_program step=end_the_output");
        let _ = self.heard.send(Heard::Over);
    }
}

pub(crate) struct WatchParams<'a> {
    pub(crate) child: &'a ConsoleChild,
    pub(crate) master: &'a MasterSlot,
    pub(crate) output: Box<dyn Read + Send>,
    pub(crate) input: &'a PtyInput,
    pub(crate) cursor: CursorReply,
}

pub(crate) fn watch(
    WatchParams {
        child,
        master,
        output,
        input,
        cursor,
    }: WatchParams<'_>,
) -> Box<dyn Read + Send> {
    let (heard, listener) = sync_channel(HEARD_AHEAD);
    let drain = Arc::new(Drain::default());
    let pump = Pump {
        output,
        heard: heard.clone(),
        drain: Arc::clone(&drain),
        answers: match cursor {
            CursorReply::FromView => None,
            CursorReply::FromApp => Some(input.clone()),
        },
    };
    let closing = Closing {
        process: Arc::clone(&child.process),
        tree: child.tree.clone(),
        master: Arc::downgrade(master),
        drain,
        heard,
    };
    thread::spawn(move || pump.run());
    thread::spawn(move || closing.run());
    Box::new(Listener {
        heard: listener,
        rest: io::Cursor::new(Vec::new()),
        is_over: false,
    })
}

#[cfg(test)]
mod tests;
