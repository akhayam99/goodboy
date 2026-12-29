use std::io;
use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle, RawHandle};

use windows_sys::Win32::Foundation::INVALID_HANDLE_VALUE;
use windows_sys::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, Thread32First, Thread32Next,
    CREATE_TOOLHELP_SNAPSHOT_FLAGS, PROCESSENTRY32W, TH32CS_SNAPPROCESS, TH32CS_SNAPTHREAD,
    THREADENTRY32,
};

const WHOLE_SYSTEM: u32 = 0;

type Step<T> = unsafe extern "system" fn(RawHandle, *mut T) -> i32;

struct Rows<T> {
    flags: CREATE_TOOLHELP_SNAPSHOT_FLAGS,
    blank: T,
    first: Step<T>,
    next: Step<T>,
}

fn snapshot(flags: CREATE_TOOLHELP_SNAPSHOT_FLAGS) -> io::Result<OwnedHandle> {
    let raw = unsafe { CreateToolhelp32Snapshot(flags, WHOLE_SYSTEM) };
    if raw == INVALID_HANDLE_VALUE {
        return Err(io::Error::last_os_error());
    }
    Ok(unsafe { OwnedHandle::from_raw_handle(raw) })
}

fn read_all<T: Copy>(rows: Rows<T>) -> Option<Vec<T>> {
    let snapshot = match snapshot(rows.flags) {
        Ok(snapshot) => snapshot,
        Err(error) => {
            log::warn!("[proc] system_list_not_read reason={error}");
            return None;
        }
    };
    let mut row = rows.blank;
    let mut read = Vec::new();
    let mut has_row = unsafe { (rows.first)(snapshot.as_raw_handle(), &mut row) } != 0;
    while has_row {
        read.push(row);
        has_row = unsafe { (rows.next)(snapshot.as_raw_handle(), &mut row) } != 0;
    }
    Some(read)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Listed {
    pub(crate) pid: u32,
    pub(crate) parent: u32,
}

pub(crate) fn processes() -> Option<Vec<Listed>> {
    let rows = read_all(Rows {
        flags: TH32CS_SNAPPROCESS,
        blank: PROCESSENTRY32W {
            dwSize: size_of::<PROCESSENTRY32W>() as u32,
            ..Default::default()
        },
        first: Process32FirstW,
        next: Process32NextW,
    })?;
    let listed = rows.into_iter().map(|row| Listed {
        pid: row.th32ProcessID,
        parent: row.th32ParentProcessID,
    });
    Some(listed.collect())
}

pub(crate) fn threads_of(pid: u32) -> Vec<u32> {
    read_all(Rows {
        flags: TH32CS_SNAPTHREAD,
        blank: THREADENTRY32 {
            dwSize: size_of::<THREADENTRY32>() as u32,
            ..Default::default()
        },
        first: Thread32First,
        next: Thread32Next,
    })
    .unwrap_or_default()
    .into_iter()
    .filter(|row| row.th32OwnerProcessID == pid)
    .map(|row| row.th32ThreadID)
    .collect()
}
