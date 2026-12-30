#![cfg_attr(not(windows), allow(dead_code))]

use std::path::{Path, PathBuf};

#[cfg(test)]
mod tests;

#[cfg(all(test, windows))]
mod pty_tests;

const MARK_EACH_END: &str = r"
$global:GoodboyPrompt = $function:prompt;
$global:GoodboySeen = -1;
$global:GoodboyFault = $Error | Select-Object -First 1;
$global:LASTEXITCODE = 0;
function global:prompt {
  $was = @($?, $global:LASTEXITCODE, $global:Error.ToArray(), (& $global:GoodboyPrompt));
  Set-StrictMode -Off;
  $ran = Get-History -Count 1;
  if ($global:GoodboySeen -lt 0) {
    $global:GoodboySeen = [int]$ran.Id
  } elseif ($ran.Id -gt $global:GoodboySeen) {
    $global:GoodboySeen = $ran.Id;
    $fault = $was[2][0];
    $isOld = [object]::ReferenceEquals($fault, $global:GoodboyFault);
    $code = [int](-not $was[0]);
    if ($code -and $was[1] -and ($isOld -or $fault.Exception.ExitCode)) { $code = $was[1] };
    $line = $ran.CommandLine -replace '\p{Cc}', ' ';
    $line = $line.Substring(0, [Math]::Min(200, $line.Length));
    [Console]::Write(('{0}]633;D;{1};{2}{3}' -f [char]27, $code, $line, [char]7))
  };
  $global:GoodboyFault = $global:Error | Select-Object -First 1;
  $was[3]
}
";

fn on_one_line(script: &str) -> String {
    let lines: Vec<&str> = script.lines().map(str::trim).collect();
    lines.join(" ").trim().to_string()
}

pub(crate) fn policy_args(needs_policy: bool) -> Vec<String> {
    needs_policy
        .then_some(["-ExecutionPolicy", "RemoteSigned"])
        .into_iter()
        .flatten()
        .map(str::to_string)
        .collect()
}

pub(crate) fn hidden_script_args(script: &str, needs_policy: bool) -> Vec<String> {
    let mut args = ["-NoLogo", "-NoProfile"].map(str::to_string).to_vec();
    args.extend(policy_args(needs_policy));
    args.extend(["-Command", script].map(str::to_string));
    args
}

pub(crate) struct TerminalArgs {
    pub(crate) is_marked: bool,
    pub(crate) needs_policy: bool,
}

pub(crate) fn terminal_args(
    TerminalArgs {
        is_marked,
        needs_policy,
    }: TerminalArgs,
) -> Vec<String> {
    let mut args = vec!["-NoLogo".to_string()];
    args.extend(policy_args(needs_policy));
    if is_marked {
        args.extend(["-NoExit", "-Command"].map(str::to_string));
        args.push(on_one_line(MARK_EACH_END));
    }
    args
}

pub(crate) fn is_inbox_powershell(shell: &Path) -> bool {
    shell
        .file_name()
        .is_some_and(|name| name.eq_ignore_ascii_case("powershell.exe"))
}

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

#[cfg(windows)]
pub(crate) fn powershell() -> PathBuf {
    let installed = ["ProgramW6432", "ProgramFiles"]
        .into_iter()
        .filter_map(std::env::var_os)
        .find_map(|root| newest_pwsh(Path::new(&root)));
    installed
        .or_else(|| crate::path_env::which("pwsh").map(PathBuf::from))
        .unwrap_or_else(|| {
            crate::path_env::system32()
                .join("WindowsPowerShell")
                .join("v1.0")
                .join("powershell.exe")
        })
}

#[cfg(windows)]
fn usual_git_folders() -> Vec<PathBuf> {
    let under = |variable: &str, folder: &str| {
        std::env::var_os(variable).map(|root| PathBuf::from(root).join(folder))
    };
    [
        under("ProgramW6432", "Git"),
        under("ProgramFiles", "Git"),
        under("LOCALAPPDATA", r"Programs\Git"),
    ]
    .into_iter()
    .flatten()
    .collect()
}

#[cfg(windows)]
pub(crate) fn git_bash() -> Option<PathBuf> {
    static FOUND: std::sync::Mutex<Option<PathBuf>> = std::sync::Mutex::new(None);
    let mut found = crate::util::lock_or_recover(&FOUND);
    if !found.as_deref().is_some_and(Path::is_file) {
        let git = crate::path_env::which("git").map(PathBuf::from);
        *found = git_bash_in(git.as_deref(), &usual_git_folders());
    }
    found.clone()
}

#[cfg(windows)]
pub(crate) fn needs_policy(shell: &Path) -> bool {
    is_inbox_powershell(shell) && !crate::platform::windows_registry::has_script_policy()
}

#[cfg(windows)]
pub(crate) fn terminal_command(is_marked: bool) -> portable_pty::CommandBuilder {
    let shell = powershell();
    let needs_policy = needs_policy(&shell);
    let mut command = portable_pty::CommandBuilder::new(shell);
    command.args(terminal_args(TerminalArgs {
        is_marked,
        needs_policy,
    }));
    command
}

#[cfg(windows)]
pub(crate) fn script_command(body: &str) -> Option<portable_pty::CommandBuilder> {
    let mut command = portable_pty::CommandBuilder::new(git_bash()?);
    command.args(["-c", body]);
    Some(command)
}

#[cfg(windows)]
pub(crate) fn hidden_script_command(script: &str) -> portable_pty::CommandBuilder {
    let shell = powershell();
    let args = hidden_script_args(script, needs_policy(&shell));
    let mut command = portable_pty::CommandBuilder::new(shell);
    command.args(args);
    command
}
