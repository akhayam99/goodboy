use std::process::Child;

#[cfg(unix)]
pub(crate) fn hold_until_exited(leader: &Child) {
    loop {
        let mut info: libc::siginfo_t = unsafe { std::mem::zeroed() };
        let result = unsafe {
            libc::waitid(
                libc::P_PID,
                leader.id() as libc::id_t,
                &mut info,
                libc::WEXITED | libc::WNOWAIT,
            )
        };
        if result == 0 {
            return;
        }
        if std::io::Error::last_os_error().kind() != std::io::ErrorKind::Interrupted {
            return;
        }
    }
}

#[cfg(windows)]
pub(crate) fn hold_until_exited(leader: &Child) {
    use crate::proc::process_handle::ProcessHandle;

    let waited = ProcessHandle::of(leader).and_then(|process| process.wait_for_end());
    if let Err(error) = waited {
        log::warn!(
            "[proc] the end of process {} can't be waited for: {error}",
            leader.id()
        );
    }
}
