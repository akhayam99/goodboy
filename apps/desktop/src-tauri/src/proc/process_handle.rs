use std::io;
use std::os::windows::io::{
    AsHandle, AsRawHandle, BorrowedHandle, FromRawHandle, OwnedHandle, RawHandle,
};
use std::path::PathBuf;
use std::time::Duration;

use windows_sys::Win32::Foundation::{ERROR_ACCESS_DENIED, FILETIME, WAIT_OBJECT_0};
use windows_sys::Win32::System::Threading::{
    GetExitCodeProcess, GetProcessTimes, OpenProcess, OpenThread, QueryFullProcessImageNameW,
    ResumeThread, TerminateProcess, WaitForSingleObject, INFINITE, PROCESS_NAME_WIN32,
    PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_SET_QUOTA, PROCESS_SYNCHRONIZE, PROCESS_TERMINATE,
    THREAD_SUSPEND_RESUME,
};

use crate::proc::toolhelp;

const LONGEST_PATH: usize = 32_768;
const RESUME_REFUSED: u32 = u32::MAX;

pub(crate) const ENDED_BY_US: u32 = 1;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Reach {
    Watch,
    Control,
}

impl Reach {
    fn rights(self) -> u32 {
        let watch = PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_SYNCHRONIZE;
        match self {
            Reach::Watch => watch,
            Reach::Control => watch | PROCESS_TERMINATE | PROCESS_SET_QUOTA,
        }
    }
}

#[derive(Debug)]
pub(crate) struct ProcessHandle(OwnedHandle);

fn owned(raw: RawHandle) -> io::Result<OwnedHandle> {
    if raw.is_null() {
        return Err(io::Error::last_os_error());
    }
    Ok(unsafe { OwnedHandle::from_raw_handle(raw) })
}

impl AsHandle for ProcessHandle {
    fn as_handle(&self) -> BorrowedHandle<'_> {
        self.0.as_handle()
    }
}

impl ProcessHandle {
    pub(crate) fn open(pid: u32, reach: Reach) -> io::Result<Self> {
        owned(unsafe { OpenProcess(reach.rights(), 0, pid) }).map(Self)
    }

    pub(crate) fn of(process: &impl AsHandle) -> io::Result<Self> {
        process.as_handle().try_clone_to_owned().map(Self)
    }

    pub(crate) fn of_console_child(child: &dyn portable_pty::Child) -> io::Result<Self> {
        let raw = child
            .as_raw_handle()
            .ok_or_else(|| io::Error::other("the program has no process handle"))?;
        let borrowed = unsafe { BorrowedHandle::borrow_raw(raw) };
        borrowed.try_clone_to_owned().map(Self)
    }

    fn raw(&self) -> RawHandle {
        self.0.as_raw_handle()
    }

    pub(crate) fn has_ended_within(&self, budget: Duration) -> bool {
        let millis = u32::try_from(budget.as_millis()).unwrap_or(INFINITE - 1);
        unsafe { WaitForSingleObject(self.raw(), millis) == WAIT_OBJECT_0 }
    }

    pub(crate) fn has_ended(&self) -> bool {
        self.has_ended_within(Duration::ZERO)
    }

    pub(crate) fn wait_for_end(&self) -> io::Result<()> {
        if unsafe { WaitForSingleObject(self.raw(), INFINITE) } == WAIT_OBJECT_0 {
            return Ok(());
        }
        Err(io::Error::last_os_error())
    }

    pub(crate) fn exit_code(&self) -> io::Result<u32> {
        let mut code = 0;
        if unsafe { GetExitCodeProcess(self.raw(), &mut code) } == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(code)
    }

    pub(crate) fn end(&self) -> io::Result<()> {
        if unsafe { TerminateProcess(self.raw(), ENDED_BY_US) } != 0 || self.has_ended() {
            return Ok(());
        }
        Err(io::Error::last_os_error())
    }

    pub(crate) fn started_at(&self) -> Option<u64> {
        let never = FILETIME {
            dwLowDateTime: 0,
            dwHighDateTime: 0,
        };
        let (mut started, mut ended, mut kernel, mut user) = (never, never, never, never);
        let is_read = unsafe {
            GetProcessTimes(self.raw(), &mut started, &mut ended, &mut kernel, &mut user)
        } != 0;
        is_read
            .then_some(u64::from(started.dwHighDateTime) << 32 | u64::from(started.dwLowDateTime))
    }

    pub(crate) fn program(&self) -> Option<PathBuf> {
        let mut text = vec![0_u16; LONGEST_PATH];
        let mut length = text.len() as u32;
        let is_read = unsafe {
            QueryFullProcessImageNameW(
                self.raw(),
                PROCESS_NAME_WIN32,
                text.as_mut_ptr(),
                &mut length,
            )
        } != 0;
        is_read.then(|| PathBuf::from(String::from_utf16_lossy(&text[..length as usize])))
    }
}

pub(crate) fn is_pid_alive(pid: u32) -> bool {
    match ProcessHandle::open(pid, Reach::Watch) {
        Ok(process) => !process.has_ended(),
        Err(error) => error.raw_os_error() == Some(ERROR_ACCESS_DENIED as i32),
    }
}

fn resume_thread(id: u32) -> io::Result<u32> {
    let thread = owned(unsafe { OpenThread(THREAD_SUSPEND_RESUME, 0, id) })?;
    let times_held = unsafe { ResumeThread(thread.as_raw_handle()) };
    if times_held == RESUME_REFUSED {
        return Err(io::Error::last_os_error());
    }
    Ok(times_held)
}

pub(crate) fn let_run(pid: u32) -> io::Result<()> {
    let mut refused = None;
    for thread in toolhelp::threads_of(pid) {
        match resume_thread(thread) {
            Ok(0) => {}
            Ok(_) => return Ok(()),
            Err(error) => refused = Some(error),
        }
    }
    Err(refused.unwrap_or_else(|| io::Error::other("its first thread was not found")))
}
