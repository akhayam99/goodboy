use std::ffi::{OsStr, OsString};
use std::fs::{File, OpenOptions};
use std::io;
use std::os::windows::ffi::OsStrExt;
use std::os::windows::fs::OpenOptionsExt;
use std::os::windows::io::{AsRawHandle, RawHandle};
use std::time::{Duration, Instant};

use tokio::net::windows::named_pipe::{NamedPipeServer, ServerOptions};
use windows_sys::Win32::Foundation::ERROR_PIPE_BUSY;
use windows_sys::Win32::Security::Authorization::{
    ConvertStringSecurityDescriptorToSecurityDescriptorW, SDDL_REVISION_1,
};
use windows_sys::Win32::Security::SECURITY_ATTRIBUTES;
use windows_sys::Win32::Storage::FileSystem::{SECURITY_IDENTIFICATION, SECURITY_SQOS_PRESENT};
use windows_sys::Win32::System::Pipes::{
    GetNamedPipeClientProcessId, GetNamedPipeServerProcessId, WaitNamedPipeW,
};

use crate::proc::system_memory::SystemMemory;
use crate::proc::user_sid::{is_same_user, own_sid};

const LONGEST_NAP_MS: u32 = 250;

type AskForPid = unsafe extern "system" fn(RawHandle, *mut u32) -> i32;

fn ended_by_zero(text: &OsStr) -> Vec<u16> {
    text.encode_wide().chain([0]).collect()
}

struct PrivateSecurity(SystemMemory);

impl PrivateSecurity {
    fn for_current_user() -> Option<Self> {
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

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Turnout {
    Opening,
    Joining,
}

pub(crate) fn fresh_name(purpose: &str) -> OsString {
    format!(r"\\.\pipe\goodboy-{purpose}-{}", crate::util::uuid_v4()).into()
}

pub(crate) struct Caller {
    pub(crate) stream: NamedPipeServer,
    pub(crate) pid: u32,
}

pub(crate) struct Listener {
    name: OsString,
    security: PrivateSecurity,
    free_end: NamedPipeServer,
}

impl Listener {
    pub(crate) fn open(name: OsString) -> io::Result<Self> {
        Self::on(name, Turnout::Opening)
    }

    pub(crate) fn beside(&self) -> io::Result<Self> {
        Self::on(self.name.clone(), Turnout::Joining)
    }

    fn on(name: OsString, turnout: Turnout) -> io::Result<Self> {
        let security = PrivateSecurity::for_current_user()
            .ok_or_else(|| io::Error::other("no pipe can be kept to this account"))?;
        let free_end = free_end_of(&name, &security, turnout)?;
        Ok(Self {
            name,
            security,
            free_end,
        })
    }

    pub(crate) async fn next(&mut self) -> io::Result<Option<Caller>> {
        let arrival = self.free_end.connect().await;
        let spare = free_end_of(&self.name, &self.security, Turnout::Joining)?;
        let stream = std::mem::replace(&mut self.free_end, spare);
        if let Err(error) = arrival {
            log::warn!("[proc] a caller left its pipe at once: {error}");
            return Ok(None);
        }
        let pid = pid_told_by(GetNamedPipeClientProcessId, &stream);
        let Some(pid) = pid.filter(|pid| is_same_user(*pid)) else {
            log::warn!("[proc] refused a caller of another user");
            return Ok(None);
        };
        Ok(Some(Caller { stream, pid }))
    }
}

fn free_end_of(
    name: &OsStr,
    security: &PrivateSecurity,
    turnout: Turnout,
) -> io::Result<NamedPipeServer> {
    let mut attributes = security.attributes();
    unsafe {
        ServerOptions::new()
            .reject_remote_clients(true)
            .first_pipe_instance(turnout == Turnout::Opening)
            .create_with_security_attributes_raw(name, std::ptr::from_mut(&mut attributes).cast())
    }
}

fn pid_told_by(ask: AskForPid, pipe: &impl AsRawHandle) -> Option<u32> {
    let mut pid = 0;
    let is_told = unsafe { ask(pipe.as_raw_handle(), &mut pid) } != 0;
    (is_told && pid != 0).then_some(pid)
}

fn nap_until_an_end_is_free(name: &OsStr) {
    let name = ended_by_zero(name);
    unsafe { WaitNamedPipeW(name.as_ptr(), LONGEST_NAP_MS) };
}

pub(crate) fn call(name: &OsStr, patience: Duration) -> io::Result<File> {
    let give_up_at = Instant::now() + patience;
    let pipe = loop {
        let dialled = OpenOptions::new()
            .read(true)
            .write(true)
            .custom_flags(SECURITY_SQOS_PRESENT | SECURITY_IDENTIFICATION)
            .open(name);
        let is_engaged = dialled
            .as_ref()
            .is_err_and(|error| error.raw_os_error() == Some(ERROR_PIPE_BUSY as i32));
        if !is_engaged || Instant::now() >= give_up_at {
            break dialled?;
        }
        nap_until_an_end_is_free(name);
    };
    let is_ours = pid_told_by(GetNamedPipeServerProcessId, &pipe).is_some_and(is_same_user);
    if !is_ours {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "another user holds this pipe",
        ));
    }
    Ok(pipe)
}

#[cfg(test)]
mod tests {
    use super::*;

    const PATIENCE: Duration = Duration::from_secs(10);

    fn runtime() -> tokio::runtime::Runtime {
        tokio::runtime::Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build()
            .expect("a runtime")
    }

    fn open_as_nobody(name: &OsStr) -> io::Result<File> {
        use windows_sys::Win32::Security::{ImpersonateAnonymousToken, RevertToSelf};
        use windows_sys::Win32::System::Threading::GetCurrentThread;

        if unsafe { ImpersonateAnonymousToken(GetCurrentThread()) } == 0 {
            return Err(io::Error::last_os_error());
        }
        let opened = OpenOptions::new().read(true).open(name);
        unsafe { RevertToSelf() };
        opened
    }

    #[test]
    fn a_caller_is_told_by_its_process_and_reads_what_we_write() {
        use std::io::Read;
        use tokio::io::AsyncWriteExt;

        let runtime = runtime();
        let name = fresh_name("test");
        let mut listener = {
            let _inside = runtime.enter();
            Listener::open(name.clone()).expect("a pipe")
        };
        let answer = runtime.spawn(async move {
            let mut caller = listener.next().await.expect("a pipe").expect("a caller");
            caller
                .stream
                .write_all(b"perch\xc3\xa9")
                .await
                .expect("write");
            caller.pid
        });

        let mut heard = String::new();
        call(&name, PATIENCE)
            .expect("an open pipe")
            .read_to_string(&mut heard)
            .expect("an answer");

        assert_eq!(heard, "perché");
        assert_eq!(
            runtime.block_on(answer).expect("the server side"),
            std::process::id()
        );
    }

    #[test]
    fn a_caller_that_is_not_this_user_is_refused_by_the_pipe_itself() {
        let runtime = runtime();
        let _inside = runtime.enter();
        let (open, private) = (fresh_name("test"), fresh_name("test"));
        let _open = ServerOptions::new().create(&open).expect("a common pipe");
        let _private = Listener::open(private.clone()).expect("a private pipe");

        let through_open = open_as_nobody(&open);
        let through_private = open_as_nobody(&private);

        assert!(through_open.is_ok(), "{through_open:?}");
        assert_eq!(
            through_private.expect_err("refused").kind(),
            io::ErrorKind::PermissionDenied
        );
    }

    #[test]
    fn a_name_that_someone_holds_is_never_opened_again() {
        let runtime = runtime();
        let _inside = runtime.enter();
        let name = fresh_name("test");
        let _holder = ServerOptions::new().create(&name).expect("a holder");

        assert!(Listener::open(name).is_err());
        assert_ne!(fresh_name("test"), fresh_name("test"));
    }
}
