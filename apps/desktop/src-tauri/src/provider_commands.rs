use std::collections::HashMap;

const CURL_CLAUDE: &str = "curl -fsSL https://claude.ai/install.sh | bash";
const CURL_CODEX: &str =
    "curl -fsSL https://chatgpt.com/codex/install.sh | CODEX_NON_INTERACTIVE=1 sh";
const CURL_COPILOT: &str = "curl -fsSL https://gh.io/copilot-install | bash";
const CURL_CURSOR: &str = "curl https://cursor.com/install -fsS | bash";
const CURL_GEMINI: &str = "curl -fsSL https://antigravity.google/cli/install.sh | bash";
const IRM_GEMINI: &str =
    "powershell -Command \"irm https://antigravity.google/cli/install.ps1 | iex\"";
const CURL_OPENCODE: &str = "curl -fsSL https://opencode.ai/install | bash -s -- --version 1.19.6";
const NPM_CODEX: &str = "npm install -g @openai/codex@latest";
const NPM_COPILOT: &str = "npm install -g @github/copilot@latest";
const NPM_OPENCODE: &str = "npm install -g opencode-ai@latest";

const UPDATE_ACTION: &str = "update";
const UPDATE_WITH_NPM: &str = "update-with-npm";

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
    Row {
        provider: "anthropic",
        action: "install",
        darwin: CURL_CLAUDE,
        linux: CURL_CLAUDE,
        win32: Some("powershell -Command \"irm https://claude.ai/install.ps1 | iex\""),
    },
    same("anthropic", UPDATE_ACTION, "claude update"),
    same("anthropic", "login", "claude auth login --claudeai"),
    same("anthropic", "logout", "claude auth logout"),
    Row {
        provider: "cursor",
        action: "install",
        darwin: CURL_CURSOR,
        linux: CURL_CURSOR,
        win32: Some("irm 'https://cursor.com/install?win32=true' | iex"),
    },
    unix_only("cursor", "login", "cursor-agent login"),
    unix_only("cursor", "logout", "cursor-agent logout"),
    Row {
        provider: "codex",
        action: "install",
        darwin: CURL_CODEX,
        linux: CURL_CODEX,
        win32: Some(NPM_CODEX),
    },
    Row {
        provider: "codex",
        action: UPDATE_ACTION,
        darwin: CURL_CODEX,
        linux: CURL_CODEX,
        win32: Some(NPM_CODEX),
    },
    same("codex", UPDATE_WITH_NPM, NPM_CODEX),
    same("codex", "login", "codex login"),
    same("codex", "logout", "codex logout"),
    Row {
        provider: "copilot",
        action: "install",
        darwin: CURL_COPILOT,
        linux: CURL_COPILOT,
        win32: Some("winget install GitHub.Copilot"),
    },
    same("copilot", UPDATE_ACTION, "copilot update"),
    same("copilot", UPDATE_WITH_NPM, NPM_COPILOT),
    same("copilot", "login", "copilot login"),
    Row {
        provider: "gemini",
        action: "install",
        darwin: CURL_GEMINI,
        linux: CURL_GEMINI,
        win32: Some(IRM_GEMINI),
    },
    same("gemini", UPDATE_ACTION, "agy update"),
    same("gemini", "login", "agy login"),
    same("gemini", "logout", "agy logout"),
    Row {
        provider: "opencode",
        action: "install",
        darwin: CURL_OPENCODE,
        linux: CURL_OPENCODE,
        win32: Some(NPM_OPENCODE),
    },
    Row {
        provider: "opencode",
        action: UPDATE_ACTION,
        darwin: CURL_OPENCODE,
        linux: CURL_OPENCODE,
        win32: Some(NPM_OPENCODE),
    },
    same("opencode", UPDATE_WITH_NPM, NPM_OPENCODE),
    same("opencode", "login", "opencode auth login"),
    same("opencode", "logout", "opencode auth logout"),
];

#[derive(Debug, thiserror::Error)]
pub enum ProviderCommandError {
    #[error("no {action} command for provider: {provider}")]
    Unknown { provider: String, action: String },
    #[error("environment variable not allowed: {0}")]
    EnvNotAllowed(String),
    #[error("{action} for {provider} is unavailable on this system")]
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
    is_from_npm: bool,
    platform: Platform,
) -> Result<&'static str, ProviderCommandError> {
    let owner = match OPENCODE_FAMILY.contains(&provider) {
        true => "opencode",
        false => provider,
    };
    let row_of = |action: &str| {
        ROWS.iter()
            .find(|row| row.provider == owner && row.action == action)
    };
    let found = match action {
        UPDATE_WITH_NPM => None,
        UPDATE_ACTION if is_from_npm => row_of(UPDATE_WITH_NPM).or_else(|| row_of(UPDATE_ACTION)),
        _ => row_of(action),
    };
    let row = found.ok_or_else(|| ProviderCommandError::Unknown {
        provider: provider.to_string(),
        action: action.to_string(),
    })?;
    pick(row, platform).ok_or_else(|| ProviderCommandError::Unavailable {
        provider: provider.to_string(),
        action: action.to_string(),
    })
}

fn is_from_npm(path: &std::path::Path) -> bool {
    std::fs::canonicalize(path).is_ok_and(|real| {
        real.components()
            .any(|part| part.as_os_str() == "node_modules")
    })
}

fn is_installed_with_npm(provider: &str) -> bool {
    crate::providers::binary_of(provider)
        .and_then(crate::path_env::which)
        .is_some_and(|path| is_from_npm(std::path::Path::new(&path)))
}

pub fn lifecycle_command(
    provider: &str,
    action: &str,
) -> Result<&'static str, ProviderCommandError> {
    command_for(
        provider,
        action,
        action == UPDATE_ACTION && is_installed_with_npm(provider),
        this_platform(),
    )
}

const NPM_GLOBAL_INSTALL: &str = "npm install -g ";
const PUBLIC_NPM_REGISTRY: &str = "https://registry.npmjs.org/";

#[cfg(not(windows))]
const PIPED_TO_A_SHELL: [&str; 3] = ["| bash", "| sh", "| CODEX_NON_INTERACTIVE=1 sh"];

#[cfg(not(windows))]
pub fn as_script(command: &str) -> String {
    if PIPED_TO_A_SHELL.iter().any(|pipe| command.contains(pipe)) {
        return format!("set -o pipefail\n{command}");
    }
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
         exit 1",
    )
}

#[cfg_attr(not(windows), allow(dead_code))]
fn powershell_script(command: &str) -> String {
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
Write-Host "npm did not reach the registry it is set to use ($registry). Installing from the public npm registry for this install only. Your npm settings stay as they are."
Write-Host ''
{command} --registry={PUBLIC_NPM_REGISTRY}
if ($?) {{ exit 0 }}
exit 1
"#,
    )
}

#[cfg(windows)]
pub fn as_script(command: &str) -> String {
    powershell_script(command)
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
        assert!(lifecycle_command("cursor", "update").is_err());
        assert!(lifecycle_command("copilot", "logout").is_err());
        assert!(lifecycle_command("codex", UPDATE_WITH_NPM).is_err());
    }

    #[test]
    fn every_listed_row_resolves() {
        for row in ROWS.iter().filter(|row| row.action != UPDATE_WITH_NPM) {
            for platform in [Platform::Darwin, Platform::Linux] {
                assert!(command_for(row.provider, row.action, false, platform).is_ok());
            }
        }
        for provider in OPENCODE_FAMILY {
            for action in ["install", UPDATE_ACTION, "login", "logout"] {
                assert!(command_for(provider, action, false, this_platform()).is_ok());
            }
        }
    }

    #[test]
    fn opencode_family_shares_one_command() {
        assert_eq!(
            lifecycle_command("moonshot", "login").unwrap(),
            lifecycle_command("opencode", "login").unwrap()
        );
    }

    #[cfg(not(target_os = "windows"))]
    #[test]
    fn no_install_needs_npm() {
        for provider in [
            "anthropic",
            "codex",
            "copilot",
            "cursor",
            "gemini",
            "opencode",
        ] {
            let install = lifecycle_command(provider, "install").unwrap();
            assert!(!install.contains("npm"), "{provider}: {install}");
        }
    }

    #[cfg(not(target_os = "windows"))]
    #[test]
    fn an_update_follows_the_way_the_tool_came() {
        for (provider, with_npm, without) in [
            ("codex", NPM_CODEX, CURL_CODEX),
            ("copilot", NPM_COPILOT, "copilot update"),
            ("openrouter", NPM_OPENCODE, CURL_OPENCODE),
            ("anthropic", "claude update", "claude update"),
            ("gemini", "agy update", "agy update"),
        ] {
            assert_eq!(
                command_for(provider, UPDATE_ACTION, true, this_platform()).unwrap(),
                with_npm
            );
            assert_eq!(
                command_for(provider, UPDATE_ACTION, false, this_platform()).unwrap(),
                without
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn a_tool_from_npm_is_told_by_where_its_link_ends() {
        let root = std::env::temp_dir().join(format!("goodboy-from-npm-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        let package = root.join("lib/node_modules/@openai/codex/bin");
        std::fs::create_dir_all(&package).unwrap();
        std::fs::create_dir_all(root.join("bin")).unwrap();
        std::fs::write(package.join("codex.js"), "").unwrap();
        std::fs::write(root.join("bin/claude"), "").unwrap();
        std::os::unix::fs::symlink(package.join("codex.js"), root.join("bin/codex")).unwrap();

        assert!(is_from_npm(&root.join("bin/codex")));
        assert!(!is_from_npm(&root.join("bin/claude")));
        assert!(!is_from_npm(&root.join("bin/gone")));
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn macos_and_linux_keep_their_rows_and_windows_gets_its_own() {
        for platform in [Platform::Darwin, Platform::Linux] {
            assert_eq!(
                command_for("cursor", "install", false, platform).unwrap(),
                "curl https://cursor.com/install -fsS | bash"
            );
            assert_eq!(
                command_for("cursor", "login", false, platform).unwrap(),
                "cursor-agent login"
            );
            assert_eq!(
                command_for("gemini", "install", false, platform).unwrap(),
                CURL_GEMINI
            );
        }
        assert_eq!(
            command_for("cursor", "install", false, Platform::Win32).unwrap(),
            "irm 'https://cursor.com/install?win32=true' | iex"
        );
        for (provider, action) in [
            ("anthropic", "login"),
            ("codex", "logout"),
            ("copilot", "update"),
            ("gemini", "login"),
            ("opencode", "login"),
        ] {
            assert_eq!(
                command_for(provider, action, false, Platform::Win32).unwrap(),
                command_for(provider, action, false, Platform::Darwin).unwrap()
            );
        }
    }

    #[test]
    fn a_step_with_no_documented_windows_command_is_unavailable_not_guessed() {
        for action in ["login", "logout"] {
            let refused = command_for("cursor", action, false, Platform::Win32).unwrap_err();
            assert!(
                matches!(refused, ProviderCommandError::Unavailable { .. }),
                "{action}"
            );
        }
        assert!(matches!(
            command_for("copilot", "logout", false, Platform::Win32),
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
        let plain = powershell_script("claude update");
        assert!(plain.starts_with("claude update\nif ($?) { exit 0 }\n"));
        assert!(plain.contains("exit $LASTEXITCODE"));
        let install = powershell_script(NPM_CODEX);
        assert!(install.contains("Get-Command npm"));
        assert!(install.contains(
            "npm install -g @openai/codex@latest --registry=https://registry.npmjs.org/"
        ));
        assert!(!install.contains("npm config set"));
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
        let script = as_script(NPM_CODEX);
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
                "install -g @openai/codex@latest",
                "config get registry",
                "ping --fetch-timeout=10000 --fetch-retries=0",
                "install -g @openai/codex@latest --registry=https://registry.npmjs.org/",
            ]
        );
    }

    #[cfg(windows)]
    #[test]
    fn a_failing_windows_step_reports_its_own_exit_code() {
        let shell = crate::windows_shell::powershell().expect("powershell");
        let out = std::process::Command::new(shell)
            .args(crate::windows_shell::hidden_script_args(
                &powershell_script("cmd /c exit 7"),
            ))
            .output()
            .expect("run powershell");
        assert_eq!(out.status.code(), Some(7));
    }

    #[cfg(not(windows))]
    #[test]
    fn only_a_global_npm_install_gets_the_registry_fallback() {
        assert_eq!(as_script("claude update"), "claude update");
        let npm = as_script(NPM_CODEX);
        assert!(npm.starts_with("npm install -g @openai/codex@latest && exit 0\n"));
        assert!(npm.contains(
            "npm install -g @openai/codex@latest --registry=https://registry.npmjs.org/"
        ));
        assert!(!npm.contains("npm config set"));
        assert!(!npm.contains("npmrc"));
    }

    #[cfg(not(target_os = "windows"))]
    #[test]
    fn no_install_or_update_of_codex_asks_a_question() {
        for action in ["install", UPDATE_ACTION] {
            let command = command_for("codex", action, false, this_platform()).unwrap();
            assert!(
                command.ends_with("| CODEX_NON_INTERACTIVE=1 sh"),
                "{command}"
            );
        }
    }

    #[cfg(not(target_os = "windows"))]
    #[test]
    fn every_downloaded_installer_fails_when_its_download_fails() {
        let curled = ROWS.iter().filter_map(|row| {
            pick(row, this_platform())
                .filter(|command| command.starts_with("curl "))
                .map(|command| (row, command))
        });
        for (row, command) in curled {
            assert!(
                as_script(command).starts_with("set -o pipefail\n"),
                "{} {}",
                row.provider,
                row.action
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn an_installer_that_never_arrived_is_a_failure() {
        let failed = std::process::Command::new("bash")
            .arg("-c")
            .arg(as_script("false | bash"))
            .status()
            .unwrap();
        let done = std::process::Command::new("bash")
            .arg("-c")
            .arg(as_script("true | bash"))
            .status()
            .unwrap();

        assert!(!failed.success());
        assert!(done.success());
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
                .arg(as_script(NPM_CODEX))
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
                    "install -g @openai/codex@latest",
                    "config get registry",
                    "ping --fetch-timeout=10000 --fetch-retries=0",
                    "install -g @openai/codex@latest --registry=https://registry.npmjs.org/",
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
