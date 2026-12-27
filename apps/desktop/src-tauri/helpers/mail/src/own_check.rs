use std::path::Path;

type ResponsibleFn = unsafe extern "C" fn(libc::pid_t) -> libc::pid_t;

pub fn is_on_its_own() -> bool {
    let name = c"responsibility_get_pid_responsible_for_pid";
    let found = unsafe { libc::dlsym(libc::RTLD_DEFAULT, name.as_ptr()) };
    if found.is_null() {
        return false;
    }
    let responsible: ResponsibleFn = unsafe { std::mem::transmute(found) };
    let own = unsafe { libc::getpid() };
    unsafe { responsible(own) == own }
}

fn is_app(path: &Path) -> bool {
    path.extension()
        .is_some_and(|extension| extension.eq_ignore_ascii_case("app"))
}

pub fn is_inside_another_app(program: &Path) -> bool {
    program.ancestors().filter(|path| is_app(path)).count() != 1
}

pub fn leave_nothing_open() {
    let names: Vec<_> = std::env::vars_os().map(|(name, _)| name).collect();
    for name in names {
        std::env::remove_var(name);
    }
    unsafe {
        let nowhere = libc::open(c"/dev/null".as_ptr(), libc::O_RDWR);
        if nowhere < 0 {
            libc::_exit(1);
        }
        for file in 0..=2 {
            libc::dup2(nowhere, file);
        }
        if nowhere > 2 {
            libc::close(nowhere);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_copy_that_stands_alone_may_work() {
        let copy = "/Users/robin/Library/Application Support/com.goodboy.desktop/Goodboy Mail.app/Contents/MacOS/goodboy-mail";
        assert!(!is_inside_another_app(Path::new(copy)));
        for program in [
            "/Applications/Goodboy.app/Contents/Helpers/Goodboy Mail.app/Contents/MacOS/goodboy-mail",
            "/Applications/Other.APP/Goodboy Mail.app/Contents/MacOS/goodboy-mail",
            "/usr/local/bin/goodboy-mail",
        ] {
            assert!(is_inside_another_app(Path::new(program)), "{program}");
        }
    }
}
