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
    use std::os::windows::io::AsRawHandle;

    if !crate::proc::job::wait_forever(leader.as_raw_handle()) {
        log::warn!(
            "[reap] the end of process {} can't be waited for: {}",
            leader.id(),
            std::io::Error::last_os_error()
        );
    }
}
