use std::ffi::OsStr;
use std::process::Command;

pub(crate) fn program(name: impl AsRef<OsStr>) -> Command {
    let mut command = Command::new(name);
    without_a_console_window(&mut command);
    command
}

#[cfg(windows)]
fn without_a_console_window(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    use windows_sys::Win32::System::Threading::CREATE_NO_WINDOW;

    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
fn without_a_console_window(_command: &mut Command) {}

#[cfg(test)]
mod tests {
    use crate::util::source_scan::{hits_in, production_hits};

    const BARE: &[&str] = &["Command::new("];

    #[test]
    fn every_program_is_built_here_in_production_code() {
        let offenders = production_hits(BARE, &["proc/program.rs"]);

        assert!(
            offenders.is_empty(),
            "build it with proc::program::program, so no console window flashes: {offenders:?}"
        );
    }

    #[test]
    fn a_bare_command_is_found_and_one_in_a_test_is_not() {
        let bare = "fn a() {\n    let b = std::process::Command::new(\"gh\");\n}\n";
        let tested = "#[cfg(test)]\nmod tests {\n    fn a() { Command::new(\"gh\"); }\n}\n";

        assert_eq!(hits_in(bare, BARE), [2]);
        assert!(hits_in(tested, BARE).is_empty());
        assert!(hits_in("let a = CommandBuilder::new(\"gh\");", BARE).is_empty());
    }
}
