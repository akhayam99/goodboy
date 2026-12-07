use std::io::Read;
use std::os::windows::io::{AsRawHandle, OwnedHandle};
use std::sync::{Arc, Condvar, Mutex};
use std::thread;
use std::time::Duration;

use portable_pty::{Child, ChildKiller, ExitStatus};

use crate::proc::job::{self, Job};
use crate::proc::pty::{CursorReply, MasterCell, MasterSlot, PtyChild, PtyInput};
use crate::util::lock_or_recover;

const READER_DRAIN_BUDGET: Duration = Duration::from_secs(5);
const CURSOR_QUERY: &[u8] = b"\x1b[6n";
const CURSOR_ANSWER: &[u8] = b"\x1b[1;1R";

pub(crate) struct JobChild {
    inner: PtyChild,
    job: Option<Arc<Job>>,
}

impl std::fmt::Debug for JobChild {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("JobChild")
            .field("pid", &self.inner.process_id())
            .field("job", &self.job)
            .finish()
    }
}

pub(crate) fn adopt(inner: PtyChild) -> PtyChild {
    let job = match (Child::as_raw_handle(inner.as_ref()), inner.process_id()) {
        (Some(handle), Some(pid)) => Job::adopt(handle, pid),
        _ => None,
    };
    Box::new(JobChild { inner, job })
}

impl JobChild {
    fn handle(&self) -> std::io::Result<std::os::windows::io::RawHandle> {
        Child::as_raw_handle(self.inner.as_ref())
            .ok_or_else(|| std::io::Error::other("the child has no process handle"))
    }
}

impl ChildKiller for JobChild {
    fn kill(&mut self) -> std::io::Result<()> {
        let Some(job) = self.job.as_ref() else {
            return self.inner.kill();
        };
        job.terminate();
        Ok(())
    }

    fn clone_killer(&self) -> Box<dyn ChildKiller + Send + Sync> {
        Box::new(JobKiller {
            job: self.job.clone(),
            root: self.inner.clone_killer(),
        })
    }
}

impl Child for JobChild {
    fn try_wait(&mut self) -> std::io::Result<Option<ExitStatus>> {
        let handle = self.handle()?;
        if !job::wait_for_exit(handle, Duration::ZERO) {
            return Ok(None);
        }
        job::exit_code(handle).map(|code| Some(ExitStatus::with_exit_code(code)))
    }

    fn wait(&mut self) -> std::io::Result<ExitStatus> {
        let handle = self.handle()?;
        if !job::wait_forever(handle) {
            return Err(std::io::Error::last_os_error());
        }
        job::exit_code(handle).map(ExitStatus::with_exit_code)
    }

    fn process_id(&self) -> Option<u32> {
        self.inner.process_id()
    }

    fn as_raw_handle(&self) -> Option<std::os::windows::io::RawHandle> {
        Child::as_raw_handle(self.inner.as_ref())
    }
}

#[derive(Debug)]
struct JobKiller {
    job: Option<Arc<Job>>,
    root: Box<dyn ChildKiller + Send + Sync>,
}

impl ChildKiller for JobKiller {
    fn kill(&mut self) -> std::io::Result<()> {
        let Some(job) = self.job.as_ref() else {
            return self.root.kill();
        };
        job.terminate();
        Ok(())
    }

    fn clone_killer(&self) -> Box<dyn ChildKiller + Send + Sync> {
        Box::new(JobKiller {
            job: self.job.clone(),
            root: self.root.clone_killer(),
        })
    }
}

#[derive(Default)]
struct Drained {
    is_done: Mutex<bool>,
    signal: Condvar,
}

impl Drained {
    fn mark(&self) {
        *lock_or_recover(&self.is_done) = true;
        self.signal.notify_all();
    }

    fn wait(&self, budget: Duration) -> bool {
        let guard = lock_or_recover(&self.is_done);
        let (guard, _) = self
            .signal
            .wait_timeout_while(guard, budget, |is_done| !*is_done)
            .unwrap_or_else(|error| error.into_inner());
        *guard
    }
}

#[derive(Default)]
pub(crate) struct CursorQueryScan {
    matched: usize,
}

impl CursorQueryScan {
    pub(crate) fn count(&mut self, bytes: &[u8]) -> usize {
        let mut found = 0;
        for byte in bytes {
            self.matched = advance(self.matched, *byte);
            if self.matched == CURSOR_QUERY.len() {
                found += 1;
                self.matched = 0;
            }
        }
        found
    }
}

fn advance(matched: usize, byte: u8) -> usize {
    if byte == CURSOR_QUERY[matched] {
        return matched + 1;
    }
    if byte == CURSOR_QUERY[0] {
        return 1;
    }
    0
}

struct DrainingReader {
    inner: Box<dyn Read + Send>,
    drained: Arc<Drained>,
    answer: Option<(PtyInput, CursorQueryScan)>,
}

impl Read for DrainingReader {
    fn read(&mut self, buffer: &mut [u8]) -> std::io::Result<usize> {
        let count = match self.inner.read(buffer) {
            Ok(count) => count,
            Err(error) => {
                self.drained.mark();
                return Err(error);
            }
        };
        if count == 0 {
            self.drained.mark();
            return Ok(0);
        }
        let Some((input, scan)) = self.answer.as_mut() else {
            return Ok(count);
        };
        for _ in 0..scan.count(&buffer[..count]) {
            let _ = input.send(CURSOR_ANSWER.to_vec());
        }
        Ok(count)
    }
}

impl Drop for DrainingReader {
    fn drop(&mut self) {
        self.drained.mark();
    }
}

pub(crate) struct WatchParams<'a> {
    pub(crate) child: &'a PtyChild,
    pub(crate) master: &'a MasterSlot,
    pub(crate) reader: Box<dyn Read + Send>,
    pub(crate) input: &'a PtyInput,
    pub(crate) cursor: CursorReply,
}

pub(crate) fn watch(params: WatchParams<'_>) -> Box<dyn Read + Send> {
    let WatchParams {
        child,
        master,
        reader,
        input,
        cursor,
    } = params;
    let drained = Arc::new(Drained::default());
    let answer = match cursor {
        CursorReply::FromView => None,
        CursorReply::FromApp => Some((input.clone(), CursorQueryScan::default())),
    };
    let watched = Child::as_raw_handle(child.as_ref()).and_then(job::duplicate);
    match watched {
        Some(process) => close_after_exit(process, Arc::downgrade(master), Arc::clone(&drained)),
        None => log::warn!("[pty] no process handle to watch, the console closes with the session"),
    }
    Box::new(DrainingReader {
        inner: reader,
        drained,
        answer,
    })
}

fn close_after_exit(
    process: OwnedHandle,
    master: std::sync::Weak<MasterCell>,
    drained: Arc<Drained>,
) {
    thread::spawn(move || {
        job::wait_forever(process.as_raw_handle());
        if let Some(master) = master.upgrade() {
            let closing = lock_or_recover(&master).take();
            drop(closing);
        }
        if !drained.wait(READER_DRAIN_BUDGET) {
            log::warn!("[pty] the output reader did not reach the end after the console closed");
        }
    });
}

#[cfg(test)]
mod tests;
