use std::io;
use std::os::windows::io::{AsHandle, AsRawHandle, FromRawHandle, OwnedHandle};
use std::time::{Duration, Instant};

use windows_sys::Win32::Foundation::ERROR_MORE_DATA;
use windows_sys::Win32::System::JobObjects::{
    AssignProcessToJobObject, CreateJobObjectW, IsProcessInJob,
    JobObjectBasicAccountingInformation, JobObjectBasicProcessIdList,
    JobObjectExtendedLimitInformation, QueryInformationJobObject, SetInformationJobObject,
    TerminateJobObject, JOBOBJECTINFOCLASS, JOBOBJECT_BASIC_ACCOUNTING_INFORMATION,
    JOBOBJECT_BASIC_PROCESS_ID_LIST, JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JOB_OBJECT_LIMIT,
    JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
};

use crate::proc::process_handle::{ProcessHandle, ENDED_BY_US};

const NO_LIMIT: JOB_OBJECT_LIMIT = 0;
const FIRST_LIST_ROOM: usize = 64;
const EMPTY_POLL: Duration = Duration::from_millis(20);

#[derive(Debug)]
pub(crate) struct Job(OwnedHandle);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Usage {
    pub(crate) running: u32,
    pub(crate) processor_time: u64,
}

impl Job {
    pub(crate) fn that_ends_with_us() -> io::Result<Self> {
        let raw = unsafe { CreateJobObjectW(std::ptr::null(), std::ptr::null()) };
        if raw.is_null() {
            return Err(io::Error::last_os_error());
        }
        let job = Self(unsafe { OwnedHandle::from_raw_handle(raw) });
        job.limit(JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE)?;
        Ok(job)
    }

    fn limit(&self, flags: JOB_OBJECT_LIMIT) -> io::Result<()> {
        let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
        limits.BasicLimitInformation.LimitFlags = flags;
        let is_set = unsafe {
            SetInformationJobObject(
                self.0.as_raw_handle(),
                JobObjectExtendedLimitInformation,
                std::ptr::from_ref(&limits).cast(),
                size_of_val(&limits) as u32,
            )
        } != 0;
        if !is_set {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }

    pub(crate) fn let_go(&self) {
        if let Err(error) = self.limit(NO_LIMIT) {
            log::warn!("[proc] what a run left open will close with it: {error}");
        }
    }

    pub(crate) fn take(&self, process: &ProcessHandle) -> io::Result<()> {
        let process = process.as_handle().as_raw_handle();
        if unsafe { AssignProcessToJobObject(self.0.as_raw_handle(), process) } == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }

    pub(crate) fn holds(&self, process: &ProcessHandle) -> bool {
        let process = process.as_handle().as_raw_handle();
        let mut is_inside = 0;
        let is_read =
            unsafe { IsProcessInJob(process, self.0.as_raw_handle(), &mut is_inside) } != 0;
        is_read && is_inside != 0
    }

    pub(crate) fn end_all(&self) {
        if unsafe { TerminateJobObject(self.0.as_raw_handle(), ENDED_BY_US) } == 0 {
            log::warn!(
                "[proc] a run could not be ended: {}",
                io::Error::last_os_error()
            );
        }
    }

    fn read<T>(&self, class: JOBOBJECTINFOCLASS, room: &mut [T]) -> io::Result<()> {
        let is_read = unsafe {
            QueryInformationJobObject(
                self.0.as_raw_handle(),
                class,
                room.as_mut_ptr().cast(),
                size_of_val(room) as u32,
                std::ptr::null_mut(),
            )
        } != 0;
        if !is_read {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }

    pub(crate) fn usage(&self) -> Option<Usage> {
        let mut told = [JOBOBJECT_BASIC_ACCOUNTING_INFORMATION::default()];
        self.read(JobObjectBasicAccountingInformation, &mut told)
            .ok()?;
        let [told] = told;
        let spent = told.TotalUserTime.saturating_add(told.TotalKernelTime);
        Some(Usage {
            running: told.ActiveProcesses,
            processor_time: u64::try_from(spent).unwrap_or_default(),
        })
    }

    pub(crate) fn members(&self) -> Vec<u32> {
        let mut room = FIRST_LIST_ROOM;
        loop {
            let mut words = vec![0_usize; LIST_HEAD_WORDS + room];
            match self.read(JobObjectBasicProcessIdList, &mut words) {
                Ok(()) => return pids_in(&words),
                Err(error) if error.raw_os_error() == Some(ERROR_MORE_DATA as i32) => room *= 2,
                Err(error) => {
                    log::warn!("[proc] the processes of a run can't be listed: {error}");
                    return Vec::new();
                }
            }
        }
    }

    pub(crate) fn is_empty_within(&self, budget: Duration) -> bool {
        let deadline = Instant::now() + budget;
        while self.usage().is_some_and(|usage| usage.running > 0) {
            if Instant::now() >= deadline {
                return false;
            }
            std::thread::sleep(EMPTY_POLL);
        }
        true
    }
}

const LIST_HEAD_WORDS: usize =
    std::mem::offset_of!(JOBOBJECT_BASIC_PROCESS_ID_LIST, ProcessIdList) / size_of::<usize>();

fn pids_in(words: &[usize]) -> Vec<u32> {
    let head = words.as_ptr().cast::<JOBOBJECT_BASIC_PROCESS_ID_LIST>();
    let listed = unsafe { (*head).NumberOfProcessIdsInList } as usize;
    words
        .iter()
        .skip(LIST_HEAD_WORDS)
        .take(listed)
        .filter_map(|pid| u32::try_from(*pid).ok())
        .collect()
}
