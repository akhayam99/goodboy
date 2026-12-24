#[cfg(unix)]
pub(crate) fn is_secret_mode(local: libc::tcflag_t) -> bool {
    local & libc::ECHO == 0 && local & libc::ICANON != 0
}

#[cfg(unix)]
pub(crate) fn secret_input_of(master: &dyn portable_pty::MasterPty) -> Option<bool> {
    let modes = master.get_termios()?;
    Some(is_secret_mode(modes.local_flags.bits()))
}

#[cfg(not(unix))]
pub(crate) fn secret_input_of(_master: &dyn portable_pty::MasterPty) -> Option<bool> {
    None
}

#[cfg(all(test, unix))]
mod tests {
    use super::{is_secret_mode, secret_input_of};
    use portable_pty::{native_pty_system, PtySize};

    #[test]
    fn echo_off_with_line_input_is_a_secret_prompt() {
        assert!(is_secret_mode(libc::ICANON));
        assert!(is_secret_mode(libc::ICANON | libc::ISIG));
    }

    #[test]
    fn echo_on_and_raw_input_are_not_a_secret_prompt() {
        assert!(!is_secret_mode(libc::ICANON | libc::ECHO));
        assert!(!is_secret_mode(0));
        assert!(!is_secret_mode(libc::ECHO));
    }

    #[test]
    fn a_fresh_pty_echoes_and_reads_as_not_secret() {
        let pair = native_pty_system()
            .openpty(PtySize::default())
            .expect("open pty");
        assert_eq!(secret_input_of(pair.master.as_ref()), Some(false));
    }
}
