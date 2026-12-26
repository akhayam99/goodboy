use std::time::Duration;

use serde::Serialize;

use super::{gh_available, GithubError};

const BREW_BIN: &str = "brew";
const INSTALL_TIMEOUT: Duration = Duration::from_secs(10 * 60);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum InstallWay {
    Homebrew,
    Page,
}

fn way_with(brew: Option<String>) -> InstallWay {
    match brew {
        Some(_) => InstallWay::Homebrew,
        None => InstallWay::Page,
    }
}

fn last_line(text: &str) -> String {
    text.lines()
        .map(str::trim)
        .rfind(|line| !line.is_empty())
        .unwrap_or("Homebrew stopped without saying why.")
        .to_string()
}

fn install_with(binary: &str, timeout: Duration) -> Result<(), GithubError> {
    let mut command = crate::path_env::command(binary);
    command
        .args(["install", "gh"])
        .env("NO_COLOR", "1")
        .env("HOMEBREW_NO_ENV_HINTS", "1");
    let result = super::run_with_timeout(command, timeout)?;
    if result.exit_code == 0 {
        return Ok(());
    }
    Err(GithubError::Validation(last_line(&result.stderr)))
}

#[tauri::command]
pub async fn gh_install_way() -> InstallWay {
    tauri::async_runtime::spawn_blocking(|| way_with(crate::path_env::which(BREW_BIN)))
        .await
        .unwrap_or(InstallWay::Page)
}

#[tauri::command]
pub async fn gh_install() -> Result<bool, GithubError> {
    tauri::async_runtime::spawn_blocking(|| {
        install_with(BREW_BIN, INSTALL_TIMEOUT)?;
        Ok(gh_available())
    })
    .await
    .map_err(|error| GithubError::Spawn(std::io::Error::other(error.to_string())))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn homebrew_installs_and_without_it_the_page_opens() {
        assert_eq!(
            way_with(Some("/opt/homebrew/bin/brew".to_string())),
            InstallWay::Homebrew
        );
        assert_eq!(way_with(None), InstallWay::Page);
    }

    #[test]
    fn a_failed_install_says_its_last_line() {
        assert_eq!(
            last_line("Fetching gh\nError: no space left on device\n\n"),
            "Error: no space left on device"
        );
        assert_eq!(last_line("\n"), "Homebrew stopped without saying why.");
    }

    #[test]
    fn a_missing_installer_is_an_error_and_never_a_success() {
        assert!(install_with("goodboy-no-such-brew", Duration::from_secs(5)).is_err());
    }
}
