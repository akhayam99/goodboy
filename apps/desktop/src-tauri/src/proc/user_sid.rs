use std::io;
use std::os::windows::ffi::OsStrExt;
use std::os::windows::io::{AsHandle, AsRawHandle, FromRawHandle, OwnedHandle};
use std::path::Path;
use std::sync::OnceLock;

use windows_sys::Win32::Foundation::ERROR_SUCCESS;
use windows_sys::Win32::Security::Authorization::{
    ConvertSidToStringSidW, GetNamedSecurityInfoW, SE_FILE_OBJECT,
};
use windows_sys::Win32::Security::{
    GetTokenInformation, TokenUser, OWNER_SECURITY_INFORMATION, PSID, SECURITY_MAX_SID_SIZE,
    TOKEN_QUERY, TOKEN_USER,
};
use windows_sys::Win32::System::Threading::OpenProcessToken;

use crate::proc::process_handle::{ProcessHandle, Reach};
use crate::proc::system_memory::SystemMemory;

const USER_WORDS: usize =
    (size_of::<TOKEN_USER>() + SECURITY_MAX_SID_SIZE as usize).div_ceil(size_of::<u64>());

struct Token(OwnedHandle);

impl Token {
    fn of(process: &ProcessHandle) -> io::Result<Self> {
        let process = process.as_handle().as_raw_handle();
        let mut token = std::ptr::null_mut();
        if unsafe { OpenProcessToken(process, TOKEN_QUERY, &mut token) } == 0 {
            return Err(io::Error::last_os_error());
        }
        Ok(Self(unsafe { OwnedHandle::from_raw_handle(token) }))
    }

    fn user(&self) -> io::Result<String> {
        let mut room = [0_u64; USER_WORDS];
        let mut used = 0;
        let is_read = unsafe {
            GetTokenInformation(
                self.0.as_raw_handle(),
                TokenUser,
                room.as_mut_ptr().cast(),
                size_of_val(&room) as u32,
                &mut used,
            )
        } != 0;
        if !is_read {
            return Err(io::Error::last_os_error());
        }
        let user = unsafe { room.as_ptr().cast::<TOKEN_USER>().read() };
        written_out(user.User.Sid)
    }
}

fn written_out(sid: PSID) -> io::Result<String> {
    let mut text = std::ptr::null_mut();
    if unsafe { ConvertSidToStringSidW(sid, &mut text) } == 0 {
        return Err(io::Error::last_os_error());
    }
    let memory = unsafe { SystemMemory::owned(text.cast()) }
        .ok_or_else(|| io::Error::other("the user has no written name"))?;
    let first = memory.address().cast::<u16>();
    let units: Vec<u16> = (0..)
        .map(|at| unsafe { first.add(at).read() })
        .take_while(|unit| *unit != 0)
        .collect();
    Ok(String::from_utf16_lossy(&units))
}

pub(crate) fn owner_of(path: &Path) -> io::Result<String> {
    let name: Vec<u16> = path.as_os_str().encode_wide().chain([0]).collect();
    let mut owner: PSID = std::ptr::null_mut();
    let mut descriptor = std::ptr::null_mut();
    let status = unsafe {
        GetNamedSecurityInfoW(
            name.as_ptr(),
            SE_FILE_OBJECT,
            OWNER_SECURITY_INFORMATION,
            &mut owner,
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            &mut descriptor,
        )
    };
    if status != ERROR_SUCCESS {
        return Err(io::Error::from_raw_os_error(status as i32));
    }
    let _descriptor = unsafe { SystemMemory::owned(descriptor) }
        .ok_or_else(|| io::Error::other("the file has no written owner"))?;
    written_out(owner)
}

fn sid_of(pid: u32) -> io::Result<String> {
    Token::of(&ProcessHandle::open(pid, Reach::Watch)?)?.user()
}

pub(crate) fn own_sid() -> Option<&'static str> {
    static OWN: OnceLock<Option<String>> = OnceLock::new();
    OWN.get_or_init(|| sid_of(std::process::id()).ok())
        .as_deref()
}

pub(crate) fn is_same_user(pid: u32) -> bool {
    let theirs = sid_of(pid).ok();
    theirs.is_some() && theirs.as_deref() == own_sid()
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
    fn a_folder_on_disk_has_a_written_owner_and_a_missing_one_has_none() {
        let folder = std::env::temp_dir();

        assert!(owner_of(&folder).expect("an owner").starts_with("S-1-"));
        assert!(owner_of(&folder.join("goodboy-no-such-file")).is_err());
    }
}
