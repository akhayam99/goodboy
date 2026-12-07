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

fn decoded(encoded: &str) -> String {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(encoded)
        .expect("base64");
    let units: Vec<u16> = bytes
        .as_chunks::<2>()
        .0
        .iter()
        .map(|pair| u16::from_le_bytes(*pair))
        .collect();
    String::from_utf16(&units).expect("utf16")
}

#[test]
fn an_encoded_command_is_utf16_little_endian_base64() {
    assert_eq!(encoded_command("ab"), "YQBiAA==");
    assert_eq!(decoded(&encoded_command("Write-Host é")), "Write-Host é");
}

#[test]
fn the_marked_terminal_wraps_the_prompt_without_touching_any_profile_file() {
    let args = terminal_args(true);
    assert_eq!(args[..3], ["-NoLogo", "-NoExit", "-EncodedCommand"]);
    let script = decoded(&args[3]);
    assert_eq!(script, EXIT_MARK_PROMPT);
    assert!(script.contains("]633;D;$__goodboy_code;$__goodboy_line"));
    assert!(script.contains("$__goodboy_ok = $global:?"));
    assert!(!script.to_lowercase().contains("$profile"));
    assert!(!script.contains("Set-Content") && !script.contains("Out-File"));
    assert_eq!(terminal_args(false), ["-NoLogo"]);
}

#[test]
fn a_hidden_script_skips_profiles_and_carries_the_script_encoded() {
    let args = hidden_script_args("claude update");
    assert_eq!(
        args[..5],
        [
            "-NoLogo",
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-EncodedCommand"
        ]
    );
    assert_eq!(decoded(&args[5]), "claude update");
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

#[test]
fn a_cmd_script_file_is_quiet_utf8_and_keeps_every_line() {
    let text = batch_text("npm install\nnpm run dev\n");
    assert_eq!(
        text,
        "@echo off\r\nchcp 65001 >nul\r\nnpm install\r\nnpm run dev\r\n"
    );
}

#[test]
fn only_a_script_file_we_wrote_is_removed() {
    let dir = scratch("files");
    let file = write_script_file(&dir, "echo acme").expect("write");
    assert!(file.starts_with(dir.join(SCRIPT_DIR)));
    let foreign = dir.join("ledger-core.cmd");
    std::fs::write(&foreign, b"echo keep").expect("foreign");

    remove_script_file(&dir, &foreign);
    remove_script_file(&dir.join("elsewhere"), &file);
    assert!(foreign.is_file());
    assert!(file.is_file());

    remove_script_file(&dir, &file);
    assert!(!file.exists());
}
