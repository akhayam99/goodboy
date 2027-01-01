use super::branch_name::branch_name_problem;
use super::error::WorktreeError;
use crate::proc::git::{Git, GitOutput};
use std::path::Path;

pub(crate) type RunGit<'a> = &'a mut dyn FnMut(&Path, &[&str]) -> Result<String, WorktreeError>;

pub(super) fn is_ancestor(cwd: &Path, ancestor: &str, descendant: &str) -> bool {
    ancestor == descendant
        || git(cwd, &["merge-base", "--is-ancestor", ancestor, descendant]).is_ok()
}

pub(crate) type GitRead<'a> = dyn Fn(&[&str]) -> Option<String> + 'a;

pub(super) fn read_in(cwd: &Path) -> impl Fn(&[&str]) -> Option<String> + '_ {
    move |args| git(cwd, args).ok()
}

pub(super) fn commit_ref_exists(cwd: &Path, reference: &str) -> bool {
    is_commit_ref(&read_in(cwd), reference)
}

pub(super) fn is_commit_ref(read: &GitRead, reference: &str) -> bool {
    read(&[
        "rev-parse",
        "--verify",
        "--quiet",
        &format!("{reference}^{{commit}}"),
    ])
    .is_some_and(|raw| !raw.trim().is_empty())
}

pub(super) fn commit_exists(cwd: &Path, sha: &str) -> bool {
    git(cwd, &["cat-file", "-e", &format!("{sha}^{{commit}}")]).is_ok()
}

pub(crate) fn validated_rev(rev: &str) -> Result<&str, WorktreeError> {
    let trimmed = rev.trim();
    if trimmed.is_empty() {
        return Err(WorktreeError::Git {
            message: "commit sha is empty".to_string(),
        });
    }
    let is_hex =
        (7..=64).contains(&trimmed.len()) && trimmed.chars().all(|c| c.is_ascii_hexdigit());
    if is_hex || trimmed == "HEAD" || branch_name_problem(trimmed).is_none() {
        return Ok(trimmed);
    }
    Err(WorktreeError::Git {
        message: format!("not a commit or branch name: {trimmed}"),
    })
}

pub(crate) fn resolve_commit(cwd: &Path, sha: &str) -> Result<String, WorktreeError> {
    let trimmed = sha.trim();
    if trimmed.is_empty() || trimmed.starts_with('-') {
        return Err(WorktreeError::Git {
            message: "commit sha is empty".to_string(),
        });
    }
    let resolved = git(
        cwd,
        &[
            "rev-parse",
            "--verify",
            "--quiet",
            &format!("{trimmed}^{{commit}}"),
        ],
    )
    .map(|out| out.trim().to_string())
    .ok()
    .filter(|s| !s.is_empty());
    resolved.ok_or_else(|| WorktreeError::Git {
        message: format!("unknown commit: {trimmed}"),
    })
}

pub(super) fn git_as_written(cwd: &Path, args: &[&str]) -> Result<String, WorktreeError> {
    let args: Vec<&str> = ["-c", "core.precomposeunicode=false"]
        .into_iter()
        .chain(args.iter().copied())
        .collect();
    git(cwd, &args)
}

pub(super) fn short_of(sha: &str) -> String {
    sha.chars().take(7).collect()
}

pub(super) fn rev_list_set(cwd: &Path, range: &str) -> std::collections::HashSet<String> {
    git(cwd, &["rev-list", range])
        .ok()
        .map(|s| {
            s.lines()
                .map(|l| l.trim().to_string())
                .filter(|l| !l.is_empty())
                .collect()
        })
        .unwrap_or_default()
}

pub(super) fn git_strs(cwd: &Path, args: &[String]) -> Result<String, WorktreeError> {
    let refs: Vec<&str> = args.iter().map(String::as_str).collect();
    git(cwd, &refs)
}

pub(crate) fn redact_credentials(raw: &str) -> String {
    crate::util::redact::redact_text(raw)
}

pub(crate) fn git(cwd: &Path, args: &[&str]) -> Result<String, WorktreeError> {
    #[cfg(test)]
    git_argv_log::record(args);

    Ok(Git::new().cwd(cwd).args(args).batch_auth().stdout()?)
}

pub(super) fn git_fed(
    cwd: &Path,
    args: &[&str],
    input: String,
) -> Result<GitOutput, WorktreeError> {
    #[cfg(test)]
    git_argv_log::record(args);

    Ok(Git::new()
        .cwd(cwd)
        .args(args)
        .batch_auth()
        .input(input)
        .output()?)
}

pub(super) fn read_beside<Beside: Send, Own>(
    beside: impl FnOnce() -> Beside + Send,
    own: impl FnOnce() -> Own,
) -> (Beside, Own) {
    std::thread::scope(|scope| {
        let running = scope.spawn(|| {
            let read = beside();
            #[cfg(test)]
            let read = (read, git_argv_log::recorded());
            read
        });
        let own = own();
        let read = running
            .join()
            .unwrap_or_else(|panic| std::panic::resume_unwind(panic));
        #[cfg(test)]
        let read = {
            git_argv_log::keep(read.1);
            read.0
        };
        (read, own)
    })
}

const PLAIN_PATHS: [&str; 2] = ["-c", "core.quotepath=false"];

pub(crate) fn git_plain_paths(cwd: &Path, args: &[&str]) -> Result<String, WorktreeError> {
    let argv: Vec<&str> = PLAIN_PATHS.iter().chain(args.iter()).copied().collect();
    git(cwd, &argv)
}

pub(crate) fn git_english(cwd: &Path, args: &[&str]) -> Result<String, WorktreeError> {
    #[cfg(test)]
    git_argv_log::record(args);

    Ok(Git::new()
        .cwd(cwd)
        .args(args)
        .batch_auth()
        .english()
        .stdout()?)
}

pub(super) fn git_output_english(cwd: &Path, args: &[&str]) -> Result<GitOutput, WorktreeError> {
    #[cfg(test)]
    git_argv_log::record(args);

    Ok(Git::new()
        .cwd(cwd)
        .args(args)
        .batch_auth()
        .english()
        .output()?)
}

#[cfg(test)]
pub(crate) mod git_argv_log {
    use std::cell::RefCell;

    thread_local! {
        static RECORDED: RefCell<Vec<Vec<String>>> = const { RefCell::new(Vec::new()) };
    }

    pub(crate) fn record(args: &[&str]) {
        RECORDED.with(|log| {
            log.borrow_mut()
                .push(args.iter().map(|arg| (*arg).to_string()).collect())
        });
    }

    pub(crate) fn keep(spawned: Vec<Vec<String>>) {
        RECORDED.with(|log| log.borrow_mut().extend(spawned));
    }

    pub(crate) fn reset() {
        RECORDED.with(|log| log.borrow_mut().clear());
    }

    pub(crate) fn recorded() -> Vec<Vec<String>> {
        RECORDED.with(|log| log.borrow().clone())
    }
}

#[cfg(test)]
mod tests;
