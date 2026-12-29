use std::time::Duration;

use crate::github::{gh_available, GhRunResult};
use crate::proc::git::{Git, GitError};

mod token_door;

use token_door::TokenDoor;

struct HostHelper {
    key: &'static str,
    helper: &'static str,
}

const HOST_HELPERS: [HostHelper; 1] = [HostHelper {
    key: "credential.https://github.com.helper",
    helper: "gh auth git-credential",
}];

fn helper_args(door: Option<&TokenDoor>) -> Vec<String> {
    HOST_HELPERS
        .iter()
        .flat_map(|entry| {
            let helper = door.map_or_else(
                || format!("!{}", entry.helper),
                |door| door.helper(entry.helper),
            );
            [
                "-c".to_string(),
                format!("{}=", entry.key),
                "-c".to_string(),
                format!("{}={helper}", entry.key),
            ]
        })
        .collect()
}

pub(crate) fn run_git_authenticated(
    args: &[&str],
    cwd: &str,
    token: Option<&str>,
) -> Result<GhRunResult, GitError> {
    run_git_authenticated_within(args, cwd, token, None)
}

pub(crate) fn run_git_authenticated_within(
    args: &[&str],
    cwd: &str,
    token: Option<&str>,
    timeout: Option<Duration>,
) -> Result<GhRunResult, GitError> {
    run_git_authenticated_cancellable(args, cwd, token, timeout, None)
}

pub(crate) fn run_git_authenticated_cancellable(
    args: &[&str],
    cwd: &str,
    token: Option<&str>,
    timeout: Option<Duration>,
    cancel_id: Option<&str>,
) -> Result<GhRunResult, GitError> {
    run_authenticated(
        Git::new().login_env().cancel_id(cancel_id),
        args,
        cwd,
        token,
        timeout,
    )
}

pub(crate) fn fetch_in_english(
    args: &[&str],
    cwd: &str,
    token: Option<&str>,
    timeout: Option<Duration>,
) -> Result<GhRunResult, GitError> {
    run_authenticated(Git::new().login_env().english(), args, cwd, token, timeout)
}

fn run_authenticated(
    mut git: Git,
    args: &[&str],
    cwd: &str,
    token: Option<&str>,
    timeout: Option<Duration>,
) -> Result<GhRunResult, GitError> {
    if let Some(limit) = timeout {
        git = git.timeout(limit);
    }
    let has_helper = gh_available();
    let door = token
        .filter(|token| has_helper && !token.is_empty())
        .map(TokenDoor::open)
        .transpose()
        .map_err(GitError::Spawn)?;
    if has_helper {
        git = git.args(helper_args(door.as_ref()));
    }
    git = git.args(args);
    if !cwd.is_empty() {
        git = git.cwd(cwd);
    }
    let output = git.output()?;
    drop(door);
    Ok(GhRunResult {
        stdout: output.stdout_lossy(),
        stderr: String::from_utf8_lossy(&output.stderr).to_string(),
        exit_code: output.status.code().unwrap_or(-1),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_missing_directory_is_a_spawn_error_and_never_a_timeout() {
        let error = run_git_authenticated(
            &["fetch", "origin"],
            "/nonexistent/harborline/ledger-core",
            None,
        )
        .unwrap_err();

        assert!(matches!(error, GitError::Spawn(_)), "{error:?}");
    }

    #[test]
    fn a_remote_that_refuses_is_a_failed_run_with_its_own_stderr() {
        let root = std::env::temp_dir().join(format!(
            "goodboy-remote-auth-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&root).unwrap();
        let cwd = root.to_string_lossy().to_string();
        let init = run_git_authenticated(&["init", "-b", "main"], &cwd, None).unwrap();
        assert_eq!(init.exit_code, 0);
        let missing = root.join("no-such-remote.git");

        let run = run_git_authenticated(
            &["fetch", "--no-tags", missing.to_str().unwrap()],
            &cwd,
            None,
        )
        .unwrap();

        assert_ne!(run.exit_code, 0);
        assert!(!run.stderr.trim().is_empty());
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn the_helper_table_names_github_only() {
        assert_eq!(HOST_HELPERS.len(), 1);
        assert_eq!(HOST_HELPERS[0].key, "credential.https://github.com.helper");
    }

    fn scratch(name: &str) -> std::path::PathBuf {
        let root =
            std::env::temp_dir().join(format!("goodboy-remote-auth-{name}-{}", std::process::id()));
        std::fs::create_dir_all(&root).unwrap();
        root
    }

    fn executable(path: &std::path::Path, body: &str) {
        std::fs::write(path, body).unwrap();
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o755)).unwrap();
        }
    }

    #[cfg(unix)]
    fn is_shut(address: &str) -> bool {
        !std::path::Path::new(address).parent().unwrap().exists()
    }

    #[cfg(windows)]
    fn is_shut(address: &str) -> bool {
        let last = std::time::Instant::now() + Duration::from_secs(5);
        while std::time::Instant::now() < last {
            let reader = std::fs::File::open(address);
            if reader.is_err_and(|error| error.kind() == std::io::ErrorKind::NotFound) {
                return true;
            }
            std::thread::sleep(Duration::from_millis(20));
        }
        false
    }

    #[cfg(unix)]
    #[test]
    fn a_hook_never_receives_the_saved_token() {
        let root = scratch("hook-env");
        let repo = root.join("ledger-core");
        std::fs::create_dir_all(&repo).unwrap();
        let cwd = repo.to_string_lossy().to_string();
        let remote = root.join("remote.git").to_string_lossy().to_string();
        let seen = root.join("seen.txt");
        let git = |args: &[&str]| {
            let run = run_git_authenticated(args, &cwd, Some("harborline-token")).unwrap();
            assert_eq!(run.exit_code, 0, "{args:?}: {}", run.stderr);
        };
        git(&["init", "-q", "-b", "main"]);
        git(&["init", "-q", "--bare", &remote]);
        git(&["config", "user.email", "dev@acme.test"]);
        git(&["config", "user.name", "Dev"]);
        let hooks = root.join("hooks");
        std::fs::create_dir_all(&hooks).unwrap();
        executable(
            &hooks.join("pre-push"),
            &format!("#!/bin/sh\nenv >> '{}'\n", seen.display()),
        );
        let hooks_path = format!("core.hooksPath={}", hooks.display());
        git(&["commit", "-q", "--allow-empty", "-m", "start"]);
        git(&["-c", &hooks_path, "push", "-q", &remote, "main"]);

        let env = std::fs::read_to_string(&seen).expect("the hook ran");
        assert!(!env.contains("harborline-token"));
        std::fs::remove_dir_all(root).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn token_spelling_probe() {
        let door = TokenDoor::open("harborline-look").unwrap();
        let native = door.address();
        let name = native.trim_start_matches(r"\\.\pipe\").to_string();
        let spellings = [
            native.clone(),
            format!(r"\\.\pipe/{name}"),
            format!(r"\\./pipe/{name}"),
            format!("//./pipe/{name}"),
            format!("/proc/sys/DosDevices/Global/PIPE/{name}"),
            format!("/proc/sys/Device/NamedPipe/{name}"),
        ];
        for spelling in spellings {
            for (way, body) in [
                (
                    "read",
                    format!("IFS= read -r seen < '{spelling}'; echo \"code=$? seen=$seen\""),
                ),
                (
                    "head",
                    format!("seen=$(head -n 1 '{spelling}'); echo \"code=$? seen=$seen\""),
                ),
            ] {
                let begun = std::time::Instant::now();
                let shown = Git::new()
                    .args(["-c", &format!("alias.look=!f() {{ {body}; }}; f"), "look"])
                    .timeout(Duration::from_secs(8))
                    .output();
                let text = shown.map_or_else(
                    |error| format!("{error:?}"),
                    |out| {
                        format!(
                            "{} | {}",
                            out.stdout_lossy().trim(),
                            out.stderr_redacted().trim()
                        )
                    },
                );
                println!(
                    "== token {way} {spelling}: {text} in {} ms",
                    begun.elapsed().as_millis()
                );
            }
        }
    }

    #[test]
    fn the_credential_helper_gets_the_token_every_time_git_asks() {
        let root = scratch("it's a helper");
        executable(
            &root.join("gh"),
            "#!/bin/sh\ncat >/dev/null\necho \"username=$1-$2-$3\"\necho \"password=$GH_TOKEN\"\n",
        );
        let usual = std::env::var_os("PATH").unwrap_or_default();
        let path = std::env::join_paths(
            std::iter::once(root.clone()).chain(std::env::split_paths(&usual)),
        )
        .unwrap();
        let door = TokenDoor::open("harborline-token").unwrap();
        let address = door.address();
        for _ in 0..3 {
            let filled = Git::new()
                .args(helper_args(Some(&door)))
                .args(["credential", "fill"])
                .env("PATH", &path)
                .input("protocol=https\nhost=github.com\n\n")
                .timeout(Duration::from_secs(20))
                .stdout()
                .unwrap();
            assert!(filled.contains("username=auth-git-credential-get"));
            assert!(filled.contains("password=harborline-token\n"));
        }
        #[cfg(unix)]
        assert!(
            !std::fs::metadata(&address).unwrap().is_file(),
            "the token never sits in a file"
        );
        #[cfg(windows)]
        assert!(address.starts_with(r"\\.\pipe\"), "{address}");
        drop(door);
        assert!(is_shut(&address), "{address} still answers");
        std::fs::remove_dir_all(root).unwrap();
    }
}
