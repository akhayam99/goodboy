use std::collections::HashMap;

const NPM_CODEX: &str = "npm install -g @openai/codex";
const NPM_OPENCODE: &str = "npm install -g opencode-ai";
const NPM_OPENCODE_LATEST: &str = "npm install -g opencode-ai@latest";
const NPM_COPILOT: &str = "npm install -g @github/copilot";
const CURL_GEMINI: &str = "curl -fsSL https://antigravity.google/cli/install.sh | bash";

const ALLOWED_ENV: &[&str] = &["NO_OPEN_BROWSER"];

struct Row {
    provider: &'static str,
    action: &'static str,
    darwin: &'static str,
    linux: &'static str,
    win32: Option<&'static str>,
}

const fn same(provider: &'static str, action: &'static str, command: &'static str) -> Row {
    Row {
        provider,
        action,
        darwin: command,
        linux: command,
        win32: Some(command),
    }
}

const fn unix_only(provider: &'static str, action: &'static str, command: &'static str) -> Row {
    Row {
        provider,
        action,
        darwin: command,
        linux: command,
        win32: None,
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Platform {
    Darwin,
    Linux,
    Win32,
}

const fn this_platform() -> Platform {
    if cfg!(target_os = "macos") {
        return Platform::Darwin;
    }
    if cfg!(target_os = "windows") {
        return Platform::Win32;
    }
    Platform::Linux
}

const OPENCODE_FAMILY: [&str; 4] = ["opencode", "openrouter", "moonshot", "custom"];

const ROWS: &[Row] = &[
    same(
        "anthropic",
        "install",
        "npm install -g @anthropic-ai/claude-code",
    ),
    same("anthropic", "update", "claude update"),
    same("anthropic", "login", "claude auth login --claudeai"),
    same("anthropic", "logout", "claude auth logout"),
    Row {
        provider: "cursor",
        action: "install",
        darwin: "curl https://cursor.com/install -fsS | bash",
        linux: "curl https://cursor.com/install -fsS | bash",
        win32: Some("irm 'https://cursor.com/install?win32=true' | iex"),
    },
    unix_only("cursor", "login", "cursor-agent login"),
    unix_only("cursor", "logout", "cursor-agent logout"),
    same("codex", "install", NPM_CODEX),
    same("codex", "update", "npm install -g @openai/codex@latest"),
    same("codex", "login", "codex login"),
    same("codex", "logout", "codex logout"),
    same("copilot", "install", NPM_COPILOT),
    same("copilot", "update", "npm install -g @github/copilot@latest"),
    same("copilot", "login", "copilot login"),
    unix_only("gemini", "install", CURL_GEMINI),
    unix_only(
        "gemini",
        "logout",
        "rm -rf ~/.gemini/antigravity-cli && echo \"antigravity credentials removed\"",
    ),
];

const OPENCODE_ROWS: &[(&str, &str)] = &[
    ("install", NPM_OPENCODE),
    ("update", NPM_OPENCODE_LATEST),
    ("login", "opencode auth login"),
    ("logout", "opencode auth logout"),
];

#[derive(Debug, thiserror::Error)]
pub enum ProviderCommandError {
    #[error("no {action} command for provider: {provider}")]
    Unknown { provider: String, action: String },
    #[error("environment variable not allowed: {0}")]
    EnvNotAllowed(String),
    #[error("{action} for {provider} cannot run on this system yet; follow the provider's docs")]
    Unavailable { provider: String, action: String },
}

crate::util::impl_error_serialize!(ProviderCommandError);

impl ProviderCommandError {
    fn kind(&self) -> &'static str {
        match self {
            ProviderCommandError::Unknown { .. } => "unknown_command",
            ProviderCommandError::EnvNotAllowed(_) => "env_not_allowed",
            ProviderCommandError::Unavailable { .. } => "unavailable",
        }
    }
}

fn pick(row: &Row, platform: Platform) -> Option<&'static str> {
    match platform {
        Platform::Darwin => Some(row.darwin),
        Platform::Linux => Some(row.linux),
        Platform::Win32 => row.win32,
    }
}

fn command_for(
    provider: &str,
    action: &str,
    platform: Platform,
) -> Result<&'static str, ProviderCommandError> {
    let unknown = || ProviderCommandError::Unknown {
        provider: provider.to_string(),
        action: action.to_string(),
    };
    if OPENCODE_FAMILY.contains(&provider) {
        return OPENCODE_ROWS
            .iter()
            .find(|(name, _)| *name == action)
            .map(|(_, command)| *command)
            .ok_or_else(unknown);
    }
    let row = ROWS
        .iter()
        .find(|row| row.provider == provider && row.action == action)
        .ok_or_else(unknown)?;
    pick(row, platform).ok_or_else(|| ProviderCommandError::Unavailable {
        provider: provider.to_string(),
        action: action.to_string(),
    })
}

pub fn lifecycle_command(
    provider: &str,
    action: &str,
) -> Result<&'static str, ProviderCommandError> {
    command_for(provider, action, this_platform())
}

const NPM_GLOBAL_INSTALL: &str = "npm install -g ";
const PUBLIC_NPM_REGISTRY: &str = "https://registry.npmjs.org/";

#[cfg_attr(windows, allow(dead_code))]
fn official_installer_hint(provider: &str) -> &'static str {
    match provider {
        "anthropic" => "printf '\\nnpm did not install Claude Code. The official installer does not use npm: curl -fsSL https://claude.ai/install.sh | bash\\n'\n",
        _ => "",
    }
}

#[cfg_attr(windows, allow(dead_code))]
fn with_registry_fallback(provider: &str, command: &str) -> String {
    if !command.starts_with(NPM_GLOBAL_INSTALL) {
        return command.to_string();
    }
    format!(
        "{command} && exit 0\n\
         status=$?\n\
         registry=$(npm config get registry 2>/dev/null)\n\
         case \"$registry\" in {PUBLIC_NPM_REGISTRY}*) exit $status ;; esac\n\
         if npm ping --fetch-timeout=10000 --fetch-retries=0 >/dev/null 2>&1; then exit $status; fi\n\
         printf '\\nnpm could not reach the registry it is set to use (%s). Installing from the public npm registry for this install only. Your npm settings stay as they are.\\n\\n' \"$registry\"\n\
         {command} --registry={PUBLIC_NPM_REGISTRY} && exit 0\n\
         {hint}exit 1",
        hint = official_installer_hint(provider),
    )
}

#[cfg_attr(not(windows), allow(dead_code))]
fn official_installer_note(provider: &str) -> &'static str {
    match provider {
        "anthropic" => "Write-Host ''\nWrite-Host 'npm did not install Claude Code. The official installer does not use npm: irm https://claude.ai/install.ps1 | iex'\n",
        _ => "",
    }
}

#[cfg_attr(not(windows), allow(dead_code))]
fn powershell_script(provider: &str, command: &str) -> String {
    if !command.starts_with(NPM_GLOBAL_INSTALL) {
        return format!(
            r#"{command}
if ($?) {{ exit 0 }}
if ($LASTEXITCODE -is [int] -and $LASTEXITCODE -ne 0) {{ exit $LASTEXITCODE }}
exit 1
"#
        );
    }
    format!(
        r#"if ($null -eq (Get-Command npm -ErrorAction SilentlyContinue)) {{
  Write-Host 'npm was not found. Install Node.js from nodejs.org, then try again.'
  exit 1
}}
{command}
if ($?) {{ exit 0 }}
$status = 1
if ($LASTEXITCODE -is [int] -and $LASTEXITCODE -ne 0) {{ $status = $LASTEXITCODE }}
$registry = "$(npm config get registry)".Trim()
if ($registry.StartsWith('{PUBLIC_NPM_REGISTRY}')) {{ exit $status }}
npm ping --fetch-timeout=10000 --fetch-retries=0 | Out-Null
if ($LASTEXITCODE -eq 0) {{ exit $status }}
Write-Host ''
Write-Host "npm could not reach the registry it is set to use ($registry). Installing from the public npm registry for this install only. Your npm settings stay as they are."
Write-Host ''
{command} --registry={PUBLIC_NPM_REGISTRY}
if ($?) {{ exit 0 }}
{note}exit 1
"#,
        note = official_installer_note(provider),
    )
}

#[cfg(not(windows))]
fn platform_script(provider: &str, command: &str) -> String {
    with_registry_fallback(provider, command)
}

#[cfg(windows)]
fn platform_script(provider: &str, command: &str) -> String {
    powershell_script(provider, command)
}

pub fn shell_command(provider: &str, action: &str) -> Result<String, ProviderCommandError> {
    lifecycle_command(provider, action).map(|command| platform_script(provider, command))
}

pub fn checked_env(
    env: Option<HashMap<String, String>>,
) -> Result<HashMap<String, String>, ProviderCommandError> {
    let env = env.unwrap_or_default();
    if let Some(key) = env.keys().find(|key| !ALLOWED_ENV.contains(&key.as_str())) {
        return Err(ProviderCommandError::EnvNotAllowed(key.clone()));
    }
    Ok(env)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn unknown_provider_is_refused() {
        assert!(lifecycle_command("evil", "login").is_err());
    }

    #[test]
    fn unknown_action_is_refused() {
        assert!(lifecycle_command("anthropic", "rm -rf ~").is_err());
        assert!(lifecycle_command("gemini", "login").is_err());
        assert!(lifecycle_command("cursor", "update").is_err());
    }

    #[test]
    fn every_listed_row_resolves() {
        for row in ROWS {
            assert!(command_for(row.provider, row.action, Platform::Darwin).is_ok());
            assert!(command_for(row.provider, row.action, Platform::Linux).is_ok());
        }
        for provider in OPENCODE_FAMILY {
            for (action, _) in OPENCODE_ROWS {
                assert!(lifecycle_command(provider, action).is_ok());
            }
        }
    }

    #[test]
    fn copilot_installs_from_npm_signs_in_through_its_own_login_and_has_no_logout() {
        assert_eq!(
            lifecycle_command("copilot", "install").unwrap(),
            "npm install -g @github/copilot"
        );
        assert_eq!(
            lifecycle_command("copilot", "update").unwrap(),
            "npm install -g @github/copilot@latest"
        );
        assert_eq!(
            lifecycle_command("copilot", "login").unwrap(),
            "copilot login"
        );
        assert!(lifecycle_command("copilot", "logout").is_err());
    }

    #[test]
    fn opencode_family_shares_one_command() {
        assert_eq!(
            lifecycle_command("moonshot", "login").unwrap(),
            lifecycle_command("opencode", "login").unwrap()
        );
    }

    #[test]
    fn macos_and_linux_keep_their_rows_and_windows_gets_its_own() {
        for platform in [Platform::Darwin, Platform::Linux] {
            assert_eq!(
                command_for("cursor", "install", platform).unwrap(),
                "curl https://cursor.com/install -fsS | bash"
            );
            assert_eq!(
                command_for("cursor", "login", platform).unwrap(),
                "cursor-agent login"
            );
            assert_eq!(
                command_for("gemini", "install", platform).unwrap(),
                CURL_GEMINI
            );
        }
        assert_eq!(
            command_for("cursor", "install", Platform::Win32).unwrap(),
            "irm 'https://cursor.com/install?win32=true' | iex"
        );
        for (provider, action) in [
            ("anthropic", "install"),
            ("anthropic", "login"),
            ("codex", "logout"),
            ("copilot", "install"),
            ("opencode", "login"),
        ] {
            assert_eq!(
                command_for(provider, action, Platform::Win32).unwrap(),
                command_for(provider, action, Platform::Darwin).unwrap()
            );
        }
    }

    #[test]
    fn a_step_with_no_documented_windows_command_is_unavailable_not_guessed() {
        for (provider, action) in [
            ("gemini", "install"),
            ("gemini", "logout"),
            ("cursor", "login"),
            ("cursor", "logout"),
        ] {
            let refused = command_for(provider, action, Platform::Win32).unwrap_err();
            assert!(
                matches!(refused, ProviderCommandError::Unavailable { .. }),
                "{provider} {action}"
            );
        }
        assert!(matches!(
            command_for("gemini", "login", Platform::Win32),
            Err(ProviderCommandError::Unknown { .. })
        ));
    }

    #[test]
    fn no_windows_row_pipes_a_remote_script_into_bash_or_deletes_a_folder() {
        for row in ROWS {
            let Some(command) = row.win32 else {
                continue;
            };
            assert!(
                !command.contains("| bash") && !command.contains("rm -rf"),
                "{command}"
            );
        }
    }

    #[test]
    fn the_windows_script_keeps_the_exit_code_and_the_npm_fallback() {
        let plain = powershell_script("anthropic", "claude update");
        assert!(plain.starts_with("claude update\nif ($?) { exit 0 }\n"));
        assert!(plain.contains("exit $LASTEXITCODE"));
        let install = powershell_script("anthropic", "npm install -g @anthropic-ai/claude-code");
        assert!(install.contains("Get-Command npm"));
        assert!(install.contains(
            "npm install -g @anthropic-ai/claude-code --registry=https://registry.npmjs.org/"
        ));
        assert!(install.contains("irm https://claude.ai/install.ps1 | iex"));
        assert!(!install.contains("npm config set"));
        let codex = powershell_script("codex", "npm install -g @openai/codex");
        assert!(!codex.contains("install.ps1"));
    }

    #[cfg(windows)]
    #[test]
    fn a_windows_install_retries_once_on_the_public_registry_through_powershell() {
        let dir = std::env::temp_dir().join(format!(
            "goodboy-fake-npm-win-{:016x}",
            rand::random::<u64>()
        ));
        std::fs::create_dir_all(&dir).expect("fake npm dir");
        let calls = dir.join("calls");
        std::fs::write(
            dir.join("npm.cmd"),
            format!(
                "@echo off\r\n>>\"{calls}\" echo %*\r\nif \"%1\"==\"config\" (echo https://npm.acme.test/& exit /b 0)\r\nif \"%1\"==\"ping\" exit /b 1\r\necho %* | findstr /c:\"registry.npmjs.org\" >nul && exit /b 0\r\nexit /b 1\r\n",
                calls = calls.display()
            ),
        )
        .expect("fake npm");
        let script = shell_command("anthropic", "install").unwrap();
        let path = std::env::join_paths(std::iter::once(dir.clone()).chain(std::env::split_paths(
            &std::env::var_os("PATH").unwrap_or_default(),
        )))
        .expect("path");
        let shell = crate::windows_shell::powershell().expect("powershell");
        let out = std::process::Command::new(shell)
            .args(crate::windows_shell::hidden_script_args(&script))
            .env("PATH", path)
            .output()
            .expect("run powershell");
        let stdout = String::from_utf8_lossy(&out.stdout);
        assert_eq!(out.status.code(), Some(0), "{stdout}");
        assert!(stdout.contains("https://npm.acme.test/"), "{stdout}");
        let logged: Vec<String> = std::fs::read_to_string(&calls)
            .unwrap_or_default()
            .lines()
            .map(|line| line.trim().to_string())
            .collect();
        assert_eq!(
            logged,
            vec![
                "install -g @anthropic-ai/claude-code",
                "config get registry",
                "ping --fetch-timeout=10000 --fetch-retries=0",
                "install -g @anthropic-ai/claude-code --registry=https://registry.npmjs.org/",
            ]
        );
    }

    #[cfg(windows)]
    #[test]
    fn a_failing_windows_step_reports_its_own_exit_code() {
        let shell = crate::windows_shell::powershell().expect("powershell");
        let out = std::process::Command::new(shell)
            .args(crate::windows_shell::hidden_script_args(
                &powershell_script("anthropic", "cmd /c exit 7"),
            ))
            .output()
            .expect("run powershell");
        assert_eq!(out.status.code(), Some(7));
    }

    #[cfg(not(windows))]
    #[test]
    fn only_a_global_npm_install_gets_the_registry_fallback() {
        assert_eq!(
            shell_command("anthropic", "update").unwrap(),
            "claude update"
        );
        assert_eq!(
            shell_command("cursor", "login").unwrap(),
            "cursor-agent login"
        );
        let install = shell_command("anthropic", "install").unwrap();
        assert!(install.starts_with("npm install -g @anthropic-ai/claude-code && exit 0\n"));
        assert!(install.contains(
            "npm install -g @anthropic-ai/claude-code --registry=https://registry.npmjs.org/"
        ));
        assert!(install.contains("https://claude.ai/install.sh"));
        let codex = shell_command("codex", "update").unwrap();
        assert!(codex.contains("--registry=https://registry.npmjs.org/"));
        assert!(!codex.contains("install.sh"));
    }

    #[test]
    fn the_fallback_never_writes_npm_config() {
        let install = shell_command("anthropic", "install").unwrap();
        assert!(!install.contains("npm config set"));
        assert!(!install.contains("npmrc"));
    }

    #[cfg(unix)]
    mod fake_npm {
        use super::*;
        use std::os::unix::fs::PermissionsExt;
        use std::path::{Path, PathBuf};

        fn stage(label: &str, ping_exit: u8, registry: &str) -> PathBuf {
            let dir = std::env::temp_dir()
                .join(format!("goodboy-fake-npm-{label}-{}", std::process::id()));
            let _ = std::fs::remove_dir_all(&dir);
            std::fs::create_dir_all(&dir).expect("create the fake npm dir");
            let script = format!(
                "#!/bin/sh\n\
                 printf '%s\\n' \"$*\" >> '{calls}'\n\
                 case \"$1\" in\n\
                 config) printf '%s\\n' '{registry}' ;;\n\
                 ping) exit {ping_exit} ;;\n\
                 install) case \"$*\" in *registry.npmjs.org*) exit 0 ;; *) exit 1 ;; esac ;;\n\
                 esac\n",
                calls = dir.join("calls").display(),
            );
            let npm = dir.join("npm");
            std::fs::write(&npm, script).expect("write the fake npm");
            std::fs::set_permissions(&npm, std::fs::Permissions::from_mode(0o755))
                .expect("make the fake npm runnable");
            dir
        }

        fn run(dir: &Path) -> (Option<i32>, String, Vec<String>) {
            let out = std::process::Command::new("bash")
                .arg("-c")
                .arg(shell_command("anthropic", "install").unwrap())
                .env("PATH", format!("{}:/usr/bin:/bin", dir.display()))
                .output()
                .expect("run the install script");
            let calls = std::fs::read_to_string(dir.join("calls"))
                .unwrap_or_default()
                .lines()
                .map(str::to_string)
                .collect();
            (
                out.status.code(),
                String::from_utf8_lossy(&out.stdout).into_owned(),
                calls,
            )
        }

        #[test]
        fn an_unreachable_registry_retries_once_on_the_public_one() {
            let dir = stage("unreachable", 1, "https://npm.acme.test/");

            let (code, stdout, calls) = run(&dir);

            assert_eq!(code, Some(0));
            assert!(stdout.contains("https://npm.acme.test/"), "{stdout}");
            assert!(stdout.contains("for this install only"), "{stdout}");
            assert_eq!(
                calls,
                vec![
                    "install -g @anthropic-ai/claude-code",
                    "config get registry",
                    "ping --fetch-timeout=10000 --fetch-retries=0",
                    "install -g @anthropic-ai/claude-code --registry=https://registry.npmjs.org/",
                ]
            );
        }

        #[test]
        fn a_reachable_registry_keeps_the_first_failure_and_never_retries() {
            let dir = stage("reachable", 0, "https://npm.acme.test/");

            let (code, _, calls) = run(&dir);

            assert_eq!(code, Some(1));
            assert_eq!(
                calls
                    .iter()
                    .filter(|call| call.starts_with("install"))
                    .count(),
                1
            );
        }

        #[test]
        fn the_public_registry_is_never_tried_twice() {
            let dir = stage("public", 1, "https://registry.npmjs.org/");

            let (code, _, calls) = run(&dir);

            assert_eq!(code, Some(1));
            assert!(!calls.iter().any(|call| call.starts_with("ping")));
        }
    }

    #[test]
    fn env_outside_the_list_is_refused() {
        let env = HashMap::from([("LD_PRELOAD".to_string(), "/tmp/x.so".to_string())]);
        assert!(checked_env(Some(env)).is_err());
        let env = HashMap::from([("PATH".to_string(), "/tmp".to_string())]);
        assert!(checked_env(Some(env)).is_err());
    }

    #[test]
    fn listed_env_and_none_pass() {
        let env = HashMap::from([("NO_OPEN_BROWSER".to_string(), "1".to_string())]);
        assert_eq!(checked_env(Some(env)).unwrap().len(), 1);
        assert!(checked_env(None).unwrap().is_empty());
    }
}
