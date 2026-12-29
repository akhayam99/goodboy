use std::ffi::OsStr;
use std::io;
use std::os::windows::ffi::OsStrExt;
use std::os::windows::io::{AsRawHandle, RawHandle};

use tokio::net::windows::named_pipe::{NamedPipeServer, ServerOptions};
use windows_sys::Win32::Foundation::INVALID_HANDLE_VALUE;
use windows_sys::Win32::Security::Authorization::{
    ConvertStringSecurityDescriptorToSecurityDescriptorW, SDDL_REVISION_1,
};
use windows_sys::Win32::Security::SECURITY_ATTRIBUTES;
use windows_sys::Win32::System::Console::{
    AttachConsole, GetStdHandle, ATTACH_PARENT_PROCESS, STD_OUTPUT_HANDLE,
};
use windows_sys::Win32::System::Pipes::{
    GetNamedPipeClientProcessId, GetNamedPipeServerProcessId, WaitNamedPipeW,
};

use crate::proc::system_memory::SystemMemory;
use crate::proc::user_sid::own_sid;

type AskForPid = unsafe extern "system" fn(RawHandle, *mut u32) -> i32;

fn ended_by_zero(text: &OsStr) -> Vec<u16> {
    text.encode_wide().chain([0]).collect()
}

pub(crate) struct PrivateSecurity(SystemMemory);

impl PrivateSecurity {
    pub(crate) fn for_current_user() -> Option<Self> {
        let everything_for_us_only = format!("D:P(A;;GA;;;{})", own_sid()?);
        let text = ended_by_zero(OsStr::new(&everything_for_us_only));
        let mut descriptor = std::ptr::null_mut();
        let is_built = unsafe {
            ConvertStringSecurityDescriptorToSecurityDescriptorW(
                text.as_ptr(),
                SDDL_REVISION_1,
                &mut descriptor,
                std::ptr::null_mut(),
            )
        } != 0;
        if !is_built {
            return None;
        }
        unsafe { SystemMemory::owned(descriptor) }.map(Self)
    }

    fn attributes(&self) -> SECURITY_ATTRIBUTES {
        SECURITY_ATTRIBUTES {
            nLength: size_of::<SECURITY_ATTRIBUTES>() as u32,
            lpSecurityDescriptor: self.0.address(),
            bInheritHandle: 0,
        }
    }
}

pub(crate) struct PipeServerParams<'a> {
    pub(crate) name: &'a OsStr,
    pub(crate) security: &'a PrivateSecurity,
    pub(crate) is_first: bool,
}

pub(crate) fn create_private_server(
    PipeServerParams {
        name,
        security,
        is_first,
    }: PipeServerParams<'_>,
) -> io::Result<NamedPipeServer> {
    let mut attributes = security.attributes();
    let mut options = ServerOptions::new();
    options
        .first_pipe_instance(is_first)
        .reject_remote_clients(true);
    unsafe {
        options
            .create_with_security_attributes_raw(name, std::ptr::from_mut(&mut attributes).cast())
    }
}

fn pid_from(ask: AskForPid, pipe: &impl AsRawHandle) -> Option<u32> {
    let mut pid = 0;
    let is_told = unsafe { ask(pipe.as_raw_handle(), &mut pid) } != 0;
    (is_told && pid != 0).then_some(pid)
}

pub(crate) fn client_pid(pipe: &impl AsRawHandle) -> Option<u32> {
    pid_from(GetNamedPipeClientProcessId, pipe)
}

pub(crate) fn server_pid(pipe: &impl AsRawHandle) -> Option<u32> {
    pid_from(GetNamedPipeServerProcessId, pipe)
}

pub(crate) fn wait_for_free_instance(name: &OsStr, timeout_ms: u32) -> bool {
    let name = ended_by_zero(name);
    unsafe { WaitNamedPipeW(name.as_ptr(), timeout_ms) != 0 }
}

pub(crate) fn attach_parent_console_when_detached() {
    let output = unsafe { GetStdHandle(STD_OUTPUT_HANDLE) };
    if !output.is_null() && output != INVALID_HANDLE_VALUE {
        return;
    }
    unsafe { AttachConsole(ATTACH_PARENT_PROCESS) };
}

#[cfg(test)]
pub(crate) fn open_as_anonymous(name: &OsStr) -> io::Result<std::fs::File> {
    use windows_sys::Win32::Security::{ImpersonateAnonymousToken, RevertToSelf};
    use windows_sys::Win32::System::Threading::GetCurrentThread;

    if unsafe { ImpersonateAnonymousToken(GetCurrentThread()) } == 0 {
        return Err(io::Error::last_os_error());
    }
    let opened = std::fs::OpenOptions::new().read(true).open(name);
    unsafe { RevertToSelf() };
    opened
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_private_descriptor_is_built_for_the_current_user() {
        assert!(PrivateSecurity::for_current_user().is_some());
    }
}
