use std::collections::HashMap;
use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle, RawHandle};
use std::sync::{Arc, LazyLock, Mutex, Weak};
use std::time::{Duration, Instant};

use windows_sys::Win32::Foundation::{
    CloseHandle, DuplicateHandle, GetLastError, DUPLICATE_SAME_ACCESS, ERROR_ACCESS_DENIED, HANDLE,
    WAIT_OBJECT_0,
};
use windows_sys::Win32::System::JobObjects::{
    AssignProcessToJobObject, CreateJobObjectW, JobObjectBasicAccountingInformation,
    JobObjectBasicProcessIdList, JobObjectExtendedLimitInformation, QueryInformationJobObject,
    SetInformationJobObject, TerminateJobObject, JOBOBJECT_BASIC_ACCOUNTING_INFORMATION,
    JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
};
use windows_sys::Win32::System::Threading::{
    GetCurrentProcess, GetExitCodeProcess, OpenProcess, QueryFullProcessImageNameW,
    WaitForSingleObject, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
    PROCESS_SYNCHRONIZE,
};

const STILL_ACTIVE: u32 = 259;
const ID_LIST_CAPACITY: usize = 1024;
const EMPTY_POLL: Duration = Duration::from_millis(20);
const TERMINATED_EXIT_CODE: u32 = 1;

static JOBS: LazyLock<Mutex<HashMap<u32, Weak<Job>>>> = LazyLock::new(Default::default);

pub(crate) struct Job {
    handle: HANDLE,
    leader: u32,
}

unsafe impl Send for Job {}
unsafe impl Sync for Job {}

impl std::fmt::Debug for Job {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("Job")
            .field("leader", &self.leader)
            .finish()
    }
}

#[repr(C)]
struct ProcessIdList {
    assigned: u32,
    listed: u32,
    ids: [usize; ID_LIST_CAPACITY],
}

fn jobs() -> std::sync::MutexGuard<'static, HashMap<u32, Weak<Job>>> {
    crate::util::lock_or_recover(&JOBS)
}

fn kill_on_close_job() -> Option<HANDLE> {
    let handle = unsafe { CreateJobObjectW(std::ptr::null(), std::ptr::null()) };
    if handle.is_null() {
        return None;
    }
    let mut limits: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = unsafe { std::mem::zeroed() };
    limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
    let is_limited = unsafe {
        SetInformationJobObject(
            handle,
            JobObjectExtendedLimitInformation,
            &limits as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION as *const std::ffi::c_void,
            std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        )
    } != 0;
    if !is_limited {
        unsafe { CloseHandle(handle) };
        return None;
    }
    Some(handle)
}

impl Job {
    pub(crate) fn assign(child: &std::process::Child) -> Option<Arc<Job>> {
        Self::adopt(child.as_raw_handle(), child.id())
    }

    pub(crate) fn adopt(process: RawHandle, leader: u32) -> Option<Arc<Job>> {
        let Some(handle) = kill_on_close_job() else {
            log::warn!(
                "[job] could not create a job for process {leader}: {}",
                std::io::Error::last_os_error()
            );
            return None;
        };
        let job = Job { handle, leader };
        let is_assigned = unsafe { AssignProcessToJobObject(handle, process as HANDLE) } != 0;
        if !is_assigned {
            log::warn!(
                "[job] process {leader} runs without a job, its children may outlive it: {}",
                std::io::Error::last_os_error()
            );
            return None;
        }
        let job = Arc::new(job);
        jobs().insert(leader, Arc::downgrade(&job));
        Some(job)
    }

    pub(crate) fn of_leader(leader: u32) -> Option<Arc<Job>> {
        jobs().get(&leader).and_then(Weak::upgrade)
    }

    pub(crate) fn terminate(&self) {
        unsafe { TerminateJobObject(self.handle, TERMINATED_EXIT_CODE) };
    }

    pub(crate) fn member_pids(&self) -> Vec<u32> {
        let mut list: Box<ProcessIdList> = Box::new(unsafe { std::mem::zeroed() });
        let is_read = unsafe {
            QueryInformationJobObject(
                self.handle,
                JobObjectBasicProcessIdList,
                list.as_mut() as *mut ProcessIdList as *mut std::ffi::c_void,
                std::mem::size_of::<ProcessIdList>() as u32,
                std::ptr::null_mut(),
            )
        } != 0;
        if !is_read {
            return Vec::new();
        }
        let listed = (list.listed as usize).min(ID_LIST_CAPACITY);
        list.ids[..listed]
            .iter()
            .filter_map(|id| u32::try_from(*id).ok())
            .collect()
    }

    pub(crate) fn active_count(&self) -> u32 {
        let mut info: JOBOBJECT_BASIC_ACCOUNTING_INFORMATION = unsafe { std::mem::zeroed() };
        let is_read = unsafe {
            QueryInformationJobObject(
                self.handle,
                JobObjectBasicAccountingInformation,
                &mut info as *mut JOBOBJECT_BASIC_ACCOUNTING_INFORMATION as *mut std::ffi::c_void,
                std::mem::size_of::<JOBOBJECT_BASIC_ACCOUNTING_INFORMATION>() as u32,
                std::ptr::null_mut(),
            )
        } != 0;
        if !is_read {
            return 0;
        }
        info.ActiveProcesses
    }

    pub(crate) fn wait_until_empty(&self, budget: Duration) -> bool {
        let deadline = Instant::now() + budget;
        loop {
            if self.active_count() == 0 {
                return true;
            }
            if Instant::now() >= deadline {
                return false;
            }
            std::thread::sleep(EMPTY_POLL);
        }
    }
}

impl Drop for Job {
    fn drop(&mut self) {
        let mut map = jobs();
        let is_mine = map
            .get(&self.leader)
            .is_some_and(|entry| std::ptr::eq(entry.as_ptr(), self as *const Job));
        if is_mine {
            map.remove(&self.leader);
        }
        drop(map);
        unsafe { CloseHandle(self.handle) };
    }
}

pub(crate) fn terminate_leader(leader: u32) -> bool {
    let Some(job) = Job::of_leader(leader) else {
        return false;
    };
    job.terminate();
    true
}

pub(crate) fn duplicate(process: RawHandle) -> Option<OwnedHandle> {
    let mut copy: HANDLE = std::ptr::null_mut();
    let is_copied = unsafe {
        DuplicateHandle(
            GetCurrentProcess(),
            process as HANDLE,
            GetCurrentProcess(),
            &mut copy,
            0,
            0,
            DUPLICATE_SAME_ACCESS,
        )
    } != 0;
    if !is_copied || copy.is_null() {
        return None;
    }
    Some(unsafe { OwnedHandle::from_raw_handle(copy as RawHandle) })
}

pub(crate) fn wait_for_exit(process: RawHandle, timeout: Duration) -> bool {
    let millis = u32::try_from(timeout.as_millis()).unwrap_or(u32::MAX - 1);
    unsafe { WaitForSingleObject(process as HANDLE, millis) == WAIT_OBJECT_0 }
}

pub(crate) fn wait_forever(process: RawHandle) -> bool {
    unsafe { WaitForSingleObject(process as HANDLE, u32::MAX) == WAIT_OBJECT_0 }
}

pub(crate) fn exit_code(process: RawHandle) -> std::io::Result<u32> {
    let mut code: u32 = 0;
    let is_read = unsafe { GetExitCodeProcess(process as HANDLE, &mut code) } != 0;
    if !is_read {
        return Err(std::io::Error::last_os_error());
    }
    Ok(code)
}

fn open_process(pid: u32, access: u32) -> Option<OwnedHandle> {
    let handle = unsafe { OpenProcess(access, 0, pid) };
    if handle.is_null() {
        return None;
    }
    Some(unsafe { OwnedHandle::from_raw_handle(handle as RawHandle) })
}

pub(crate) fn is_pid_alive(pid: u32) -> bool {
    if pid == 0 {
        return false;
    }
    let Some(process) = open_process(pid, PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_SYNCHRONIZE)
    else {
        return unsafe { GetLastError() } == ERROR_ACCESS_DENIED;
    };
    if wait_for_exit(process.as_raw_handle(), Duration::ZERO) {
        return false;
    }
    match exit_code(process.as_raw_handle()) {
        Ok(code) => code == STILL_ACTIVE,
        Err(_) => true,
    }
}

#[cfg(test)]
pub(crate) fn open_to_wait(pid: u32) -> Option<OwnedHandle> {
    open_process(pid, PROCESS_SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION)
}

pub(crate) fn image_path(pid: u32) -> Option<String> {
    let process = open_process(pid, PROCESS_QUERY_LIMITED_INFORMATION)?;
    let mut buffer = vec![0u16; 32_768];
    let mut length = buffer.len() as u32;
    let is_read = unsafe {
        QueryFullProcessImageNameW(
            process.as_raw_handle() as HANDLE,
            PROCESS_NAME_WIN32,
            buffer.as_mut_ptr(),
            &mut length,
        )
    } != 0;
    if !is_read {
        return None;
    }
    buffer.truncate(length as usize);
    Some(String::from_utf16_lossy(&buffer))
}
