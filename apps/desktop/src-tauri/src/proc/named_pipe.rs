use std::ffi::{c_void, OsStr};
use std::os::windows::ffi::OsStrExt;
use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle, RawHandle};
use std::sync::OnceLock;

use tokio::net::windows::named_pipe::{NamedPipeServer, ServerOptions};
use windows_sys::Win32::Foundation::{LocalFree, HANDLE, INVALID_HANDLE_VALUE};
use windows_sys::Win32::Security::Authorization::{
    ConvertSidToStringSidW, ConvertStringSecurityDescriptorToSecurityDescriptorW, SDDL_REVISION_1,
};
use windows_sys::Win32::Security::{
    GetTokenInformation, TokenUser, PSECURITY_DESCRIPTOR, SECURITY_ATTRIBUTES, TOKEN_QUERY,
    TOKEN_USER,
};
use windows_sys::Win32::System::Console::{
    AttachConsole, GetStdHandle, ATTACH_PARENT_PROCESS, STD_OUTPUT_HANDLE,
};
use windows_sys::Win32::System::Pipes::{
    GetNamedPipeClientProcessId, GetNamedPipeServerProcessId, WaitNamedPipeW,
};
use windows_sys::Win32::System::Threading::{
    GetCurrentProcess, OpenProcess, OpenProcessToken, PROCESS_QUERY_LIMITED_INFORMATION,
};

pub(crate) struct PrivateSecurity {
    descriptor: PSECURITY_DESCRIPTOR,
}

unsafe impl Send for PrivateSecurity {}
unsafe impl Sync for PrivateSecurity {}

impl Drop for PrivateSecurity {
    fn drop(&mut self) {
        unsafe { LocalFree(self.descriptor) };
    }
}

impl PrivateSecurity {
    pub(crate) fn for_current_user() -> Option<Self> {
        let sid = own_sid()?;
        let sddl = wide(OsStr::new(&format!("D:P(A;;GA;;;{sid})")));
        let mut descriptor: PSECURITY_DESCRIPTOR = std::ptr::null_mut();
        let is_built = unsafe {
            ConvertStringSecurityDescriptorToSecurityDescriptorW(
                sddl.as_ptr(),
                SDDL_REVISION_1,
                &mut descriptor,
                std::ptr::null_mut(),
            )
        } != 0;
        if !is_built || descriptor.is_null() {
            return None;
        }
        Some(Self { descriptor })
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
) -> std::io::Result<NamedPipeServer> {
    let mut attributes = SECURITY_ATTRIBUTES {
        nLength: std::mem::size_of::<SECURITY_ATTRIBUTES>() as u32,
        lpSecurityDescriptor: security.descriptor,
        bInheritHandle: 0,
    };
    unsafe {
        ServerOptions::new()
            .first_pipe_instance(is_first)
            .reject_remote_clients(true)
            .create_with_security_attributes_raw(
                name,
                &mut attributes as *mut SECURITY_ATTRIBUTES as *mut c_void,
            )
    }
}

pub(crate) fn client_pid(pipe: &impl AsRawHandle) -> Option<u32> {
    let mut pid = 0u32;
    let is_read =
        unsafe { GetNamedPipeClientProcessId(pipe.as_raw_handle() as HANDLE, &mut pid) } != 0;
    (is_read && pid != 0).then_some(pid)
}

pub(crate) fn server_pid(pipe: &impl AsRawHandle) -> Option<u32> {
    let mut pid = 0u32;
    let is_read =
        unsafe { GetNamedPipeServerProcessId(pipe.as_raw_handle() as HANDLE, &mut pid) } != 0;
    (is_read && pid != 0).then_some(pid)
}

pub(crate) fn wait_for_free_instance(name: &OsStr, timeout_ms: u32) -> bool {
    let name = wide(name);
    unsafe { WaitNamedPipeW(name.as_ptr(), timeout_ms) != 0 }
}

pub(crate) fn own_sid() -> Option<&'static str> {
    static OWN_SID: OnceLock<Option<String>> = OnceLock::new();
    OWN_SID
        .get_or_init(|| token_sid_of(unsafe { GetCurrentProcess() }))
        .as_deref()
}

pub(crate) fn is_same_user(pid: u32) -> bool {
    let Some(own) = own_sid() else {
        return false;
    };
    sid_of_process(pid).is_some_and(|sid| sid == own)
}

pub(crate) fn attach_parent_console_when_detached() {
    let output = unsafe { GetStdHandle(STD_OUTPUT_HANDLE) };
    if !output.is_null() && output != INVALID_HANDLE_VALUE {
        return;
    }
    unsafe { AttachConsole(ATTACH_PARENT_PROCESS) };
}

fn sid_of_process(pid: u32) -> Option<String> {
    let process = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid) };
    if process.is_null() {
        return None;
    }
    let process = unsafe { OwnedHandle::from_raw_handle(process as RawHandle) };
    token_sid_of(process.as_raw_handle() as HANDLE)
}

fn token_sid_of(process: HANDLE) -> Option<String> {
    let mut token: HANDLE = std::ptr::null_mut();
    if unsafe { OpenProcessToken(process, TOKEN_QUERY, &mut token) } == 0 {
        return None;
    }
    let token = unsafe { OwnedHandle::from_raw_handle(token as RawHandle) };
    let token = token.as_raw_handle() as HANDLE;
    let mut needed = 0u32;
    unsafe { GetTokenInformation(token, TokenUser, std::ptr::null_mut(), 0, &mut needed) };
    if needed == 0 {
        return None;
    }
    let mut buffer = vec![0u64; (needed as usize).div_ceil(8)];
    let is_read = unsafe {
        GetTokenInformation(
            token,
            TokenUser,
            buffer.as_mut_ptr() as *mut c_void,
            needed,
            &mut needed,
        )
    } != 0;
    if !is_read {
        return None;
    }
    let user = unsafe { &*(buffer.as_ptr() as *const TOKEN_USER) };
    let mut text: *mut u16 = std::ptr::null_mut();
    if unsafe { ConvertSidToStringSidW(user.User.Sid, &mut text) } == 0 || text.is_null() {
        return None;
    }
    let sid = unsafe { owned_wide_string(text) };
    unsafe { LocalFree(text as *mut c_void) };
    Some(sid)
}

unsafe fn owned_wide_string(text: *const u16) -> String {
    let mut length = 0usize;
    while unsafe { *text.add(length) } != 0 {
        length += 1;
    }
    String::from_utf16_lossy(unsafe { std::slice::from_raw_parts(text, length) })
}

fn wide(text: &OsStr) -> Vec<u16> {
    text.encode_wide().chain(std::iter::once(0)).collect()
}

#[cfg(test)]
pub(crate) fn open_as_anonymous(name: &OsStr) -> std::io::Result<std::fs::File> {
    use windows_sys::Win32::Security::{ImpersonateAnonymousToken, RevertToSelf};
    use windows_sys::Win32::System::Threading::GetCurrentThread;

    if unsafe { ImpersonateAnonymousToken(GetCurrentThread()) } == 0 {
        return Err(std::io::Error::last_os_error());
    }
    let opened = std::fs::OpenOptions::new().read(true).open(name);
    unsafe { RevertToSelf() };
    opened
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn this_process_belongs_to_the_user_whose_sid_it_reads() {
        let sid = own_sid().expect("the current user sid");

        assert!(sid.starts_with("S-1-"), "{sid}");
        assert!(is_same_user(std::process::id()));
        assert!(!is_same_user(0x7fff_fffe));
    }

    #[test]
    fn a_private_descriptor_is_built_for_the_current_user() {
        assert!(PrivateSecurity::for_current_user().is_some());
    }
}
