use super::*;

fn scratch(tag: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!(
        "goodboy-windows-shell-{tag}-{:016x}",
        rand::random::<u64>()
    ));
    std::fs::create_dir_all(&dir).expect("scratch dir");
    dir
}

fn touch(path: &Path) {
    std::fs::create_dir_all(path.parent().expect("parent")).expect("dirs");
    std::fs::write(path, b"").expect("file");
}

#[test]
fn the_exit_mark_is_short_text_that_anyone_can_read() {
    let args = terminal_args(TerminalArgs {
        is_marked: true,
        needs_policy: false,
    });

    let [no_logo, no_exit, flag, text] = args.as_slice() else {
        panic!("{args:?}");
    };
    assert_eq!([no_logo, no_exit, flag], ["-NoLogo", "-NoExit", "-Command"]);
    assert!(text.len() < 1_200, "{}", text.len());
    assert!(!text.contains(['\n', '"']), "{text}");
    assert!(text.contains("]633;D;"));
    assert!(!text.to_lowercase().contains("$profile"));
}

#[test]
fn a_policy_is_named_only_where_nobody_has_set_one() {
    let plain = |needs_policy| {
        terminal_args(TerminalArgs {
            is_marked: false,
            needs_policy,
        })
    };
    assert_eq!(plain(false), ["-NoLogo"]);
    assert_eq!(plain(true), ["-NoLogo", "-ExecutionPolicy", "RemoteSigned"]);
    assert!(is_inbox_powershell(Path::new("PowerShell.exe")));
    assert!(!is_inbox_powershell(Path::new("pwsh.exe")));
}

#[test]
fn a_hidden_script_skips_profiles_and_stays_readable() {
    assert_eq!(
        hidden_script_args("claude update", false),
        ["-NoLogo", "-NoProfile", "-Command", "claude update"]
    );
    assert_eq!(
        hidden_script_args("claude update", true),
        [
            "-NoLogo",
            "-NoProfile",
            "-ExecutionPolicy",
            "RemoteSigned",
            "-Command",
            "claude update"
        ]
    );
}

#[test]
fn the_newest_installed_pwsh_wins_and_previews_are_skipped() {
    let root = scratch("pwsh");
    for version in ["6", "7", "10", "7-preview"] {
        touch(&root.join("PowerShell").join(version).join("pwsh.exe"));
    }
    std::fs::create_dir_all(root.join("PowerShell").join("11")).expect("empty dir");
    assert_eq!(
        newest_pwsh(&root),
        Some(root.join("PowerShell").join("10").join("pwsh.exe"))
    );
    assert_eq!(newest_pwsh(&scratch("no-pwsh")), None);
}

#[test]
fn git_bash_is_found_next_to_git_and_needs_the_git_bash_launcher() {
    let root = scratch("git");
    let git = root.join("Git").join("cmd").join("git.exe");
    touch(&git);
    touch(&root.join("Git").join("bin").join("bash.exe"));
    assert_eq!(git_bash_in(Some(&git), &[]), None);

    touch(&root.join("Git").join("git-bash.exe"));
    assert_eq!(
        git_bash_in(Some(&git), &[]),
        Some(root.join("Git").join("bin").join("bash.exe"))
    );

    let mingw = root.join("Git").join("mingw64").join("bin").join("git.exe");
    touch(&mingw);
    assert_eq!(
        git_bash_in(Some(&mingw), &[]),
        Some(root.join("Git").join("bin").join("bash.exe"))
    );
}

#[test]
fn git_bash_falls_back_to_the_install_roots_and_never_to_another_bash() {
    let root = scratch("roots");
    let lone = root.join("Windows").join("System32").join("bash.exe");
    touch(&lone);
    assert_eq!(git_bash_in(Some(&lone), &[]), None);

    let installed = root.join("Programs").join("Git");
    touch(&installed.join("git-bash.exe"));
    touch(&installed.join("bin").join("bash.exe"));
    assert_eq!(
        git_bash_in(None, &[root.join("missing"), installed.clone()]),
        Some(installed.join("bin").join("bash.exe"))
    );
}
