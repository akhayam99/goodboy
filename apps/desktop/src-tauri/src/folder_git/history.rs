use std::path::Path;
use std::time::Duration;

use super::secret_names::is_secret_to_commit;
use super::FolderGitError;
use crate::proc::git::Git;

const HISTORY_TIMEOUT: Duration = Duration::from_secs(300);

pub(crate) fn is_secret_path(path: &str) -> bool {
    is_secret_to_commit(path.rsplit('/').next().unwrap_or(path))
}

pub(crate) fn secrets_in_history(root: &Path, tip: &str) -> Result<Vec<String>, FolderGitError> {
    let output = Git::new()
        .cwd(root)
        .env("GIT_OPTIONAL_LOCKS", "0")
        .env("GIT_NO_REPLACE_OBJECTS", "1")
        .args([
            "log",
            "-z",
            "-m",
            "--root",
            "--format=",
            "--name-only",
            "--no-renames",
            "--no-show-signature",
            "--diff-filter=A",
            tip,
            "--",
        ])
        .timeout(HISTORY_TIMEOUT)
        .output()
        .map_err(|error| FolderGitError::Git {
            message: error.to_string(),
        })?;
    if !output.success() {
        return Err(FolderGitError::Git {
            message: output.stderr_redacted().trim().to_string(),
        });
    }
    let mut found: Vec<String> = output
        .stdout_lossy()
        .split('\0')
        .map(|name| name.trim_start_matches('\n'))
        .filter(|name| !name.is_empty() && is_secret_path(name))
        .map(str::to_string)
        .collect();
    found.sort();
    found.dedup();
    Ok(found)
}

pub(crate) fn secret_in_history_line(paths: &[String]) -> Option<String> {
    let first = paths.first()?;
    match paths.len() - 1 {
        0 => Some(format!(
            "{first} is in an earlier commit and would go online."
        )),
        more => Some(format!(
            "{first} and {more} more are in earlier commits and would go online."
        )),
    }
}
