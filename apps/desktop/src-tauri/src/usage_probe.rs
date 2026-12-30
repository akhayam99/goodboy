use std::time::{Duration, Instant};

use serde::Serialize;
use thiserror::Error;

use crate::aux_spawn::{scrub_nested_session_env, CLAUDE_SETTING_SOURCES};
use crate::path_env;
use crate::proc::probe;
use crate::scratch_dir::{prepare_probe_dir, ScratchDirError};

const PROBE_TIMEOUT: Duration = Duration::from_secs(15);

#[derive(Debug, Error)]
pub enum UsageProbeError {
    #[error("could not prepare a scratch directory: {0}")]
    ScratchDir(#[from] ScratchDirError),
    #[error("could not start claude: {0}")]
    SpawnFailed(String),
    #[error("the usage probe timed out")]
    TimedOut,
    #[error("claude exited with an error: {0}")]
    NonZeroExit(String),
}

impl UsageProbeError {
    fn kind(&self) -> &'static str {
        match self {
            UsageProbeError::ScratchDir(_) => "scratch_dir",
            UsageProbeError::SpawnFailed(_) => "spawn_failed",
            UsageProbeError::TimedOut => "timed_out",
            UsageProbeError::NonZeroExit(_) => "non_zero_exit",
        }
    }
}

crate::util::impl_error_serialize!(UsageProbeError);

#[derive(Debug, Clone, Serialize)]
pub struct UsageProbeOutput {
    pub stdout: String,
    pub stderr: String,
}

fn run_probe_until(
    cwd: &str,
    args: &[&str],
    deadline: Instant,
) -> Result<UsageProbeOutput, UsageProbeError> {
    let (binary, rest) = args
        .split_first()
        .ok_or_else(|| UsageProbeError::SpawnFailed("empty command".to_string()))?;
    let mut command = path_env::command(binary);
    command.args(rest).current_dir(cwd);
    scrub_nested_session_env(&mut command);
    let out =
        probe::run(command, deadline).map_err(|e| UsageProbeError::SpawnFailed(e.to_string()))?;
    if out.timed_out {
        log::info!("[probe] usage timeout {}ms", out.elapsed.as_millis());
        return Err(UsageProbeError::TimedOut);
    }
    if out.code == Some(0) {
        return Ok(UsageProbeOutput {
            stdout: out.stdout,
            stderr: out.stderr,
        });
    }
    let msg = match out.stderr.trim().is_empty() {
        true => out.stdout,
        false => out.stderr,
    };
    Err(UsageProbeError::NonZeroExit(msg))
}

fn claude_usage_probe_blocking() -> Result<UsageProbeOutput, UsageProbeError> {
    let cwd = prepare_probe_dir("claude-usage")?;
    run_probe_until(
        &cwd,
        &[
            "claude",
            "-p",
            "/usage",
            "--output-format",
            "json",
            "--setting-sources",
            CLAUDE_SETTING_SOURCES,
            "--no-session-persistence",
        ],
        Instant::now() + PROBE_TIMEOUT,
    )
}

#[tauri::command]
pub async fn claude_usage_probe() -> Result<UsageProbeOutput, UsageProbeError> {
    tauri::async_runtime::spawn_blocking(claude_usage_probe_blocking)
        .await
        .map_err(|e| UsageProbeError::SpawnFailed(e.to_string()))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::proc::play::player_argv;

    fn probe_a_player(
        script: &str,
        deadline: Instant,
    ) -> Result<UsageProbeOutput, UsageProbeError> {
        let cwd = std::env::temp_dir().to_string_lossy().into_owned();
        let argv = player_argv(script);
        let argv: Vec<&str> = argv.iter().map(String::as_str).collect();
        run_probe_until(&cwd, &argv, deadline)
    }

    #[test]
    fn run_probe_until_reports_missing_binary_as_spawn_failed() {
        let cwd = std::env::temp_dir().to_string_lossy().into_owned();
        let result = run_probe_until(
            &cwd,
            &["goodboy-nonexistent-binary-xyz"],
            Instant::now() + Duration::from_millis(500),
        );
        assert!(matches!(result, Err(UsageProbeError::SpawnFailed(_))));
    }

    #[test]
    fn run_probe_until_captures_stdout_on_success() {
        let output = probe_a_player("say:hello exit:0", Instant::now() + PROBE_TIMEOUT)
            .expect("the program should succeed");
        assert!(output.stdout.lines().any(|line| line == "hello"));
    }

    #[test]
    fn run_probe_until_times_out_on_a_slow_command() {
        let result = probe_a_player("wait:90000", Instant::now() + Duration::from_millis(200));
        assert!(matches!(result, Err(UsageProbeError::TimedOut)));
    }

    #[test]
    fn run_probe_until_reports_a_failing_exit_as_non_zero() {
        let result = probe_a_player("complain:boom exit:1", Instant::now() + PROBE_TIMEOUT);
        match result {
            Err(UsageProbeError::NonZeroExit(msg)) => assert!(msg.contains("boom")),
            other => panic!("expected NonZeroExit, got {other:?}"),
        }
    }
}
