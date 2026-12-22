use std::path::Path;

use rusqlite::Connection;

const KNOWN_DEFAULT_BRANCHES: [&str; 4] = ["main", "master", "develop", "trunk"];

const UNKNOWN_DEFAULT_REFUSAL: &str = "A force push is refused: this checkout does not record which branch is the default of origin. Run git remote set-head origin --auto once, then try again. A plain push still works.";
const NEVER_PUSHED_REFUSAL: &str =
    "This branch is not on origin as far as this machine knows. Push it normally first.";
const ORIGIN_MOVED_REFUSAL: &str =
    "Origin changed since this machine last saw it. Fetch and check again before force pushing.";
const ORIGIN_GONE_REFUSAL: &str = "Origin has no such branch. Push it normally first.";

fn short_branch(name: &str) -> &str {
    let name = name.trim();
    let name = name.strip_prefix("refs/heads/").unwrap_or(name);
    name.strip_prefix("refs/remotes/origin/").unwrap_or(name)
}

fn short_base(name: &str) -> &str {
    let name = short_branch(name);
    name.strip_prefix("origin/").unwrap_or(name)
}

fn has_origin_ref(cwd: &Path, name: &str) -> bool {
    crate::worktree::git(
        cwd,
        &[
            "show-ref",
            "--verify",
            "--quiet",
            &format!("refs/remotes/origin/{name}"),
        ],
    )
    .is_ok()
}

fn protected_defaults(cwd: &Path) -> Vec<String> {
    if let Some(name) = crate::worktree::resolve_origin_head(cwd) {
        return vec![name];
    }
    KNOWN_DEFAULT_BRANCHES
        .iter()
        .filter(|name| has_origin_ref(cwd, name))
        .map(|name| (*name).to_string())
        .collect()
}

pub(crate) fn lease_refusal(
    cwd: &Path,
    branch: &str,
    base_branches: &[String],
) -> Result<(), String> {
    let branch = short_branch(branch);
    let is_base = base_branches
        .iter()
        .map(|base| short_base(base))
        .any(|base| !base.is_empty() && base.eq_ignore_ascii_case(branch));
    if is_base {
        return Err(format!(
            "A force push to {branch} is refused: it is the base branch of this mount. Push a branch of your own."
        ));
    }
    let defaults = protected_defaults(cwd);
    let is_base_known = base_branches
        .iter()
        .any(|base| !short_base(base).is_empty());
    if defaults.is_empty() && !is_base_known {
        return Err(UNKNOWN_DEFAULT_REFUSAL.to_string());
    }
    if defaults
        .iter()
        .any(|name| name.eq_ignore_ascii_case(branch))
    {
        return Err(format!(
            "A force push to {branch} is refused: it is the default branch of the repository. Push a branch of your own."
        ));
    }
    Ok(())
}

pub(crate) fn mount_bases(conn: &Connection, worktree_path: &str) -> Vec<String> {
    let Ok(mut statement) = conn.prepare(
        "SELECT base_branch FROM session_worktrees WHERE worktree_path = ?1 AND base_branch IS NOT NULL",
    ) else {
        return Vec::new();
    };
    let Ok(rows) = statement.query_map(rusqlite::params![worktree_path], |row| {
        row.get::<_, String>(0)
    }) else {
        return Vec::new();
    };
    rows.flatten().collect()
}

pub(crate) fn expected_origin_sha(
    cwd: &str,
    branch: &str,
    token: Option<&str>,
) -> Result<String, String> {
    let branch = short_branch(branch);
    let tracking = crate::worktree::git(
        Path::new(cwd),
        &[
            "rev-parse",
            "--verify",
            "--quiet",
            &format!("refs/remotes/origin/{branch}"),
        ],
    )
    .map(|raw| raw.trim().to_string())
    .ok()
    .filter(|sha| !sha.is_empty())
    .ok_or_else(|| NEVER_PUSHED_REFUSAL.to_string())?;
    let listing = crate::remote_auth::run_git_authenticated(
        &["ls-remote", "origin", &format!("refs/heads/{branch}")],
        cwd,
        token,
    )
    .map_err(|error| error.to_string())?;
    if listing.exit_code != 0 {
        return Err(listing.stderr.trim().to_string());
    }
    let live = listing
        .stdout
        .split_whitespace()
        .next()
        .ok_or_else(|| ORIGIN_GONE_REFUSAL.to_string())?;
    if live != tracking {
        return Err(ORIGIN_MOVED_REFUSAL.to_string());
    }
    Ok(tracking)
}

#[cfg(test)]
mod tests;
