use std::path::{Path, PathBuf};

use base64::Engine as _;

#[cfg(test)]
mod tests;

#[cfg(all(test, windows))]
mod pty_tests;

pub(crate) const EXIT_MARK_PROMPT: &str = r#"
$global:__goodboy_prompt = $function:prompt
$global:__goodboy_history = -1
$__goodboy_seen = Get-History -Count 1
if ($null -ne $__goodboy_seen) { $global:__goodboy_history = $__goodboy_seen.Id }
Remove-Variable __goodboy_seen
function global:prompt {
  $__goodboy_ok = $global:?
  $__goodboy_native = $global:LASTEXITCODE
  $__goodboy_last = Get-History -Count 1
  if ($null -ne $__goodboy_last -and $__goodboy_last.Id -ne $global:__goodboy_history) {
    $global:__goodboy_history = $__goodboy_last.Id
    $__goodboy_code = 0
    if (-not $__goodboy_ok) {
      $__goodboy_code = 1
      $__goodboy_error = $global:Error[0]
      $__goodboy_by_cmdlet = $null -ne $__goodboy_error -and $null -ne $__goodboy_error.InvocationInfo -and $__goodboy_error.InvocationInfo.HistoryId -eq $__goodboy_last.Id
      if (-not $__goodboy_by_cmdlet -and $__goodboy_native -is [int] -and $__goodboy_native -ne 0) { $__goodboy_code = $__goodboy_native }
    }
    $__goodboy_line = $__goodboy_last.CommandLine -replace '[\x00-\x1f\x7f]', ' '
    if ($__goodboy_line.Length -gt 200) { $__goodboy_line = $__goodboy_line.Substring(0, 200) }
    [Console]::Write("$([char]27)]633;D;$__goodboy_code;$__goodboy_line$([char]7)")
  }
  $global:LASTEXITCODE = $__goodboy_native
  if (-not $__goodboy_ok) { Write-Error 'goodboy' -ErrorAction Ignore }
  if ($null -eq $global:__goodboy_prompt) { return "PS $($executionContext.SessionState.Path.CurrentLocation)> " }
  & $global:__goodboy_prompt
}
"#;

#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) const CMD_SCRIPT_NOTE: &str =
    "Git Bash was not found, so this script runs in cmd.exe. Bash syntax may not work.\r\n\r\n";

const SCRIPT_DIR: &str = "goodboy-scripts";

pub(crate) fn encoded_command(script: &str) -> String {
    let bytes: Vec<u8> = script.encode_utf16().flat_map(u16::to_le_bytes).collect();
    base64::engine::general_purpose::STANDARD.encode(bytes)
}

#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn hidden_script_args(script: &str) -> Vec<String> {
    [
        "-NoLogo",
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-EncodedCommand",
    ]
    .into_iter()
    .map(str::to_string)
    .chain([encoded_command(script)])
    .collect()
}

#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn terminal_args(is_marked: bool) -> Vec<String> {
    if !is_marked {
        return vec!["-NoLogo".to_string()];
    }
    vec![
        "-NoLogo".to_string(),
        "-NoExit".to_string(),
        "-EncodedCommand".to_string(),
        encoded_command(EXIT_MARK_PROMPT),
    ]
}

#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn newest_pwsh(program_files: &Path) -> Option<PathBuf> {
    let entries = std::fs::read_dir(program_files.join("PowerShell")).ok()?;
    entries
        .flatten()
        .filter_map(|entry| {
            let version = entry.file_name().to_str()?.parse::<u32>().ok()?;
            let exe = entry.path().join("pwsh.exe");
            exe.is_file().then_some((version, exe))
        })
        .max_by_key(|(version, _)| *version)
        .map(|(_, exe)| exe)
}

#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn git_bash_in(git: Option<&Path>, roots: &[PathBuf]) -> Option<PathBuf> {
    let near = git
        .into_iter()
        .flat_map(|found| found.ancestors().skip(1).take(3));
    near.chain(roots.iter().map(PathBuf::as_path))
        .find(|root| {
            root.join("git-bash.exe").is_file() && root.join("bin").join("bash.exe").is_file()
        })
        .map(|root| root.join("bin").join("bash.exe"))
}

#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn batch_text(body: &str) -> String {
    let lines: Vec<&str> = body.lines().collect();
    format!("@echo off\r\nchcp 65001 >nul\r\n{}\r\n", lines.join("\r\n"))
}

#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn write_script_file(dir: &Path, body: &str) -> std::io::Result<PathBuf> {
    let folder = dir.join(SCRIPT_DIR);
    std::fs::create_dir_all(&folder)?;
    let file = folder.join(format!("{:016x}.cmd", rand::random::<u64>()));
    std::fs::write(&file, batch_text(body))?;
    Ok(file)
}

#[cfg_attr(not(windows), allow(dead_code))]
pub(crate) fn remove_script_file(dir: &Path, file: &Path) {
    let is_ours = file.parent() == Some(dir.join(SCRIPT_DIR).as_path())
        && file.extension().and_then(|ext| ext.to_str()) == Some("cmd");
    if !is_ours {
        return;
    }
    if let Err(error) = std::fs::remove_file(file) {
        log::info!("[scripts] script file not removed: {error}");
    }
}

#[cfg(windows)]
fn system_root() -> PathBuf {
    std::env::var_os("SystemRoot")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(r"C:\Windows"))
}

#[cfg(windows)]
pub(crate) fn cmd_exe() -> PathBuf {
    system_root().join("System32").join("cmd.exe")
}

#[cfg(windows)]
pub(crate) fn powershell() -> Option<PathBuf> {
    let installed = ["ProgramW6432", "ProgramFiles"]
        .into_iter()
        .filter_map(std::env::var_os)
        .find_map(|root| newest_pwsh(Path::new(&root)));
    if installed.is_some() {
        return installed;
    }
    if let Some(found) = crate::path_env::which("pwsh") {
        return Some(PathBuf::from(found));
    }
    let inbox = system_root()
        .join("System32")
        .join("WindowsPowerShell")
        .join("v1.0")
        .join("powershell.exe");
    inbox.is_file().then_some(inbox)
}

#[cfg(windows)]
fn find_git_bash() -> Option<PathBuf> {
    let git = crate::path_env::which("git").map(PathBuf::from);
    let roots: Vec<PathBuf> = [
        ("ProgramW6432", &["Git"][..]),
        ("ProgramFiles", &["Git"][..]),
        ("LOCALAPPDATA", &["Programs", "Git"][..]),
    ]
    .into_iter()
    .filter_map(|(name, parts)| {
        std::env::var_os(name).map(|root| {
            parts
                .iter()
                .fold(PathBuf::from(root), |dir, part| dir.join(part))
        })
    })
    .collect();
    git_bash_in(git.as_deref(), &roots)
}

#[cfg(windows)]
pub(crate) fn git_bash() -> Option<&'static Path> {
    static FOUND: std::sync::OnceLock<PathBuf> = std::sync::OnceLock::new();
    if let Some(found) = FOUND.get() {
        return Some(found.as_path());
    }
    let found = find_git_bash()?;
    Some(FOUND.get_or_init(|| found).as_path())
}

#[cfg(windows)]
pub(crate) fn terminal_command(is_marked: bool) -> portable_pty::CommandBuilder {
    let Some(shell) = powershell() else {
        return portable_pty::CommandBuilder::new(cmd_exe());
    };
    let mut command = portable_pty::CommandBuilder::new(shell);
    command.args(terminal_args(is_marked));
    command
}

pub(crate) struct ScriptLaunch {
    pub(crate) command: portable_pty::CommandBuilder,
    pub(crate) note: Option<&'static str>,
    pub(crate) file: Option<PathBuf>,
}

#[cfg(windows)]
pub(crate) fn script_launch(body: &str) -> Result<ScriptLaunch, String> {
    if let Some(bash) = git_bash() {
        let mut command = portable_pty::CommandBuilder::new(bash);
        command.arg("-c");
        command.arg(body);
        return Ok(ScriptLaunch {
            command,
            note: None,
            file: None,
        });
    }
    let file = write_script_file(&std::env::temp_dir(), body).map_err(|error| error.to_string())?;
    let mut command = portable_pty::CommandBuilder::new(cmd_exe());
    command.args(["/d", "/c"]);
    command.arg(&file);
    Ok(ScriptLaunch {
        command,
        note: Some(CMD_SCRIPT_NOTE),
        file: Some(file),
    })
}

#[cfg(windows)]
pub(crate) fn hidden_script_command(script: &str) -> portable_pty::CommandBuilder {
    let shell = powershell().unwrap_or_else(|| {
        system_root()
            .join("System32")
            .join("WindowsPowerShell")
            .join("v1.0")
            .join("powershell.exe")
    });
    let mut command = portable_pty::CommandBuilder::new(shell);
    command.args(hidden_script_args(script));
    command
}
