use super::*;
use crate::fake_cli::FakeCli;

const EMAIL: &str = "avery@harborline.test";

const QUICK: Budget = Budget {
    timeout: Duration::from_millis(1500),
    retry_delay: Duration::from_millis(50),
};

fn spawned_pids(binary: &str) -> Vec<u32> {
    let dir = std::path::Path::new(binary)
        .parent()
        .expect("the binary has a dir");
    std::fs::read_to_string(dir.join("probe.pid"))
        .unwrap_or_default()
        .lines()
        .filter_map(|line| line.trim().parse().ok())
        .collect()
}

fn stat_of(pid: u32) -> String {
    let out = std::process::Command::new("ps")
        .args(["-o", "stat=", "-p", &pid.to_string()])
        .output()
        .expect("run ps");
    String::from_utf8_lossy(&out.stdout).trim().to_string()
}

fn assert_every_probe_was_reaped(binary: &str) {
    let pids = spawned_pids(binary);
    assert!(!pids.is_empty(), "the slow fake never recorded a pid");
    for pid in pids {
        assert_eq!(stat_of(pid), "", "pid {pid} is still in the process table");
    }
}

#[test]
fn detection_reads_the_version_each_fake_cli_prints() {
    let fake = FakeCli::stage("ok");
    let cases = [
        ("anthropic", "claude", "2.1.90 (Claude Code)"),
        ("cursor", "cursor-agent", "2026.09.17-fake"),
        ("codex", "codex", "codex-cli 0.130.0"),
        ("gemini", "agy", "agy 1.1.9"),
        ("copilot", "copilot", "1.0.105"),
    ];
    for (id, binary, version) in cases {
        let path = fake.binary(binary);

        let status = detect_binary(id, &path);

        assert_eq!(
            status,
            ProviderStatus {
                id: id.to_string(),
                binary: path.clone(),
                available: true,
                version: Some(version.to_string()),
                error: None,
                path: Some(path),
                error_kind: None,
            }
        );
    }
}

#[test]
fn detection_reports_the_last_line_and_exit_code_of_a_cli_that_cannot_start() {
    let fake = FakeCli::stage("version-fail");
    let path = fake.binary("codex");

    let status = detect_binary("codex", &path);

    assert!(!status.available);
    assert_eq!(status.version, None);
    assert_eq!(
        status.error.as_deref(),
        Some("fake cli: cannot start (exited with code 1)")
    );
    assert_eq!(status.error_kind, Some(ProbeErrorKind::Exit));
}

#[test]
fn detection_gives_up_on_a_hung_cli_and_reaps_it() {
    let fake = FakeCli::stage("version-hang");
    let path = fake.binary("claude");
    path_env::resolved_path();
    let started = Instant::now();

    let status = detect_binary_within("anthropic", &path, QUICK);

    assert!(!status.available);
    assert_eq!(status.error.as_deref(), Some("detection timed out"));
    assert_eq!(status.error_kind, Some(ProbeErrorKind::Timeout));
    assert!(started.elapsed() < Duration::from_secs(6));
    assert_eq!(spawned_pids(&path).len(), 2);
    assert_every_probe_was_reaped(&path);
}

#[test]
fn detection_reports_a_missing_binary_as_not_found() {
    let fake = FakeCli::stage("ok");
    let path = fake.binary("no-such-cli");

    let status = detect_binary("codex", &path);

    assert!(!status.available);
    assert_eq!(status.version, None);
    assert!(status.error.is_some());
    assert_eq!(status.error_kind, Some(ProbeErrorKind::NotFound));
}

#[test]
fn a_slow_cli_is_never_reported_as_missing() {
    let fake = FakeCli::stage("slow");
    let path = fake.binary("agy");
    path_env::resolved_path();

    let status = detect_binary_within("gemini", &path, QUICK);

    assert_eq!(status.error_kind, Some(ProbeErrorKind::Timeout));
    assert_ne!(status.error_kind, Some(ProbeErrorKind::NotFound));
}

fn claude_calls(binary: &str) -> Vec<String> {
    let dir = std::path::Path::new(binary)
        .parent()
        .expect("the binary has a dir");
    std::fs::read_to_string(dir.join("claude-calls.txt"))
        .unwrap_or_default()
        .lines()
        .map(str::to_string)
        .collect()
}

fn claude_config(fake: &FakeCli, body: &str) -> std::path::PathBuf {
    let path = std::path::PathBuf::from(fake.work_dir()).join(".claude.json");
    std::fs::write(&path, body).expect("write the claude config");
    path
}

#[test]
fn claude_auth_asks_the_status_subcommand_only_of_a_current_cli() {
    let fake = FakeCli::stage("ok");
    let binary = fake.binary("claude");

    let auth = check_claude_auth_in(&binary, AUTH_BUDGET, None);

    assert_eq!(auth.state, AuthStateKind::Connected);
    assert_eq!(claude_calls(&binary), vec!["--version", "auth status"]);
}

#[test]
fn claude_auth_never_sends_a_prompt_to_an_old_cli() {
    let fake = FakeCli::stage("too-old");
    let binary = fake.binary("claude");
    let config = claude_config(
        &fake,
        r#"{"oauthAccount":{"emailAddress":"avery@harborline.test"}}"#,
    );

    let auth = check_claude_auth_in(&binary, AUTH_BUDGET, Some(&config));

    assert_eq!(claude_calls(&binary), vec!["--version"]);
    assert_eq!(auth.state, AuthStateKind::Connected);
    assert_eq!(auth.identity.as_deref(), Some(EMAIL));
    assert!(!auth.verified);
    assert_eq!(
        auth.reason,
        Some(AuthReason::CliTooOld {
            version: Some("2.1.37".into()),
            minimum: claude_version::CLAUDE_AUTH_MIN_VERSION.into(),
        })
    );
}

#[test]
fn an_old_cli_with_no_local_account_cannot_be_checked_and_asks_for_an_update() {
    let fake = FakeCli::stage("too-old");
    let binary = fake.binary("claude");
    let config = claude_config(&fake, r#"{"numStartups":2}"#);

    let auth = check_claude_auth_in(&binary, AUTH_BUDGET, Some(&config));

    assert_eq!(claude_calls(&binary), vec!["--version"]);
    assert_eq!(auth.state, AuthStateKind::Unknown);
    assert!(matches!(auth.reason, Some(AuthReason::CliTooOld { .. })));
}

#[test]
fn a_cli_whose_version_cannot_be_read_is_never_asked_for_its_status() {
    let fake = FakeCli::stage("version-fail");
    let binary = fake.binary("claude");

    let auth = check_claude_auth_in(&binary, AUTH_BUDGET, None);

    assert_eq!(claude_calls(&binary), vec!["--version"]);
    assert_eq!(auth.state, AuthStateKind::Unknown);
    assert_eq!(
        auth.reason,
        Some(AuthReason::CliTooOld {
            version: None,
            minimum: claude_version::CLAUDE_AUTH_MIN_VERSION.into(),
        })
    );
}

#[test]
fn claude_auth_reads_identity_and_plan_from_the_status_json() {
    let fake = FakeCli::stage("ok");

    let auth = check_claude_auth_with(&fake.binary("claude"), AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Connected);
    assert_eq!(auth.identity.as_deref(), Some(EMAIL));
    assert_eq!(auth.plan.as_deref(), Some("max"));
    assert_eq!(auth.ends_at.as_deref(), Some("2027-01-12T09:00:00Z"));
    assert!(auth.verified);
    assert_eq!(auth.reason, None);
}

#[test]
fn claude_auth_reads_a_logged_out_status_that_exits_1_as_disconnected() {
    let fake = FakeCli::stage("logged-out");

    let auth = check_claude_auth_with(&fake.binary("claude"), AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Disconnected);
    assert_eq!(auth.identity, None);
    assert_eq!(auth.reason, None);
}

#[test]
fn claude_auth_keeps_an_unrecognised_answer_unknown_with_its_reason() {
    let fake = FakeCli::stage("garbage");

    let auth = check_claude_auth_with(&fake.binary("claude"), AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Unknown);
    assert_eq!(
        auth.reason,
        Some(AuthReason::CliSaid {
            detail: "something new and unexpected".into()
        })
    );
}

#[test]
fn claude_auth_is_unknown_when_the_cli_hangs_and_the_probe_is_reaped() {
    let fake = FakeCli::stage("slow");
    let path = fake.binary("claude");
    path_env::resolved_path();

    let auth = check_claude_auth_with(&path, QUICK);

    assert_eq!(auth.state, AuthStateKind::Unknown);
    assert_eq!(
        auth.reason,
        Some(AuthReason::TimedOut {
            secs: QUICK.timeout.as_secs()
        })
    );
    assert_every_probe_was_reaped(&path);
}

#[test]
fn claude_auth_is_unknown_when_the_binary_is_missing() {
    let fake = FakeCli::stage("ok");

    let auth = check_claude_auth_with(&fake.binary("no-such-cli"), AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Unknown);
    assert_eq!(auth.reason, Some(AuthReason::NotInstalled));
}

#[test]
fn cursor_auth_confirmed_by_the_server_is_verified() {
    let fake = FakeCli::stage("confirmed");

    let auth = check_cursor_auth_with(&fake.binary("cursor-agent"), AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Connected);
    assert_eq!(auth.identity.as_deref(), Some(EMAIL));
    assert!(auth.verified);
    assert_eq!(auth.reason, None);
}

#[test]
fn cursor_auth_with_local_tokens_only_is_connected_but_not_verified() {
    let fake = FakeCli::stage("unable-to-fetch");

    let auth = check_cursor_auth_with(&fake.binary("cursor-agent"), AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Connected);
    assert_eq!(auth.identity, None);
    assert!(!auth.verified);
    assert_eq!(
        auth.reason,
        Some(AuthReason::CliSaid {
            detail: "Logged in (unable to fetch user details)".into()
        })
    );
}

#[test]
fn cursor_auth_reads_a_logged_out_json_that_exits_1_as_disconnected() {
    let fake = FakeCli::stage("logged-out");

    let auth = check_cursor_auth_with(&fake.binary("cursor-agent"), AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Disconnected);
}

#[test]
fn cursor_auth_falls_back_to_the_text_status_written_to_stderr() {
    let fake = FakeCli::stage("text-status");

    let auth = check_cursor_auth_with(&fake.binary("cursor-agent"), AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Connected);
    assert_eq!(auth.identity.as_deref(), Some(EMAIL));
    assert!(auth.verified);
}

#[test]
fn cursor_auth_is_unknown_when_the_cli_hangs_and_the_probe_is_reaped() {
    let fake = FakeCli::stage("slow");
    let path = fake.binary("cursor-agent");
    path_env::resolved_path();

    let auth = check_cursor_auth_with(&path, QUICK);

    assert_eq!(auth.state, AuthStateKind::Unknown);
    assert_every_probe_was_reaped(&path);
}

#[test]
fn codex_auth_reads_a_login_status_written_to_stderr() {
    let fake = FakeCli::stage("ok");

    let auth = check_codex_auth_with(&fake.binary("codex"), CODEX_AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Connected);
    assert_eq!(auth.identity.as_deref(), Some(EMAIL));
}

#[test]
fn codex_auth_reads_not_logged_in_with_exit_1_as_disconnected() {
    let fake = FakeCli::stage("logged-out");

    let auth = check_codex_auth_with(&fake.binary("codex"), CODEX_AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Disconnected);
}

#[test]
fn codex_auth_falls_back_to_the_older_status_subcommand() {
    let fake = FakeCli::stage("legacy-status");

    let auth = check_codex_auth_with(&fake.binary("codex"), CODEX_AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Connected);
    assert_eq!(auth.identity.as_deref(), Some(EMAIL));
}

#[test]
fn codex_auth_is_unknown_with_a_reason_when_no_subcommand_is_understood() {
    let fake = FakeCli::stage("unsupported");

    let auth = check_codex_auth_with(&fake.binary("codex"), CODEX_AUTH_BUDGET);

    assert_eq!(auth.state, AuthStateKind::Unknown);
    assert_eq!(auth.identity, None);
    assert!(auth.reason.is_some());
}

#[test]
fn codex_auth_stops_at_its_budget_when_the_cli_hangs() {
    let fake = FakeCli::stage("auth-hang");
    let path = fake.binary("codex");
    path_env::resolved_path();
    let started = Instant::now();

    let auth = check_codex_auth_with(&path, QUICK);

    assert_eq!(auth.state, AuthStateKind::Unknown);
    assert!(started.elapsed() < Duration::from_secs(6));
    assert_every_probe_was_reaped(&path);
}

#[test]
fn gemini_asks_its_own_status_when_it_has_one() {
    let signed_in = FakeCli::stage("agy-signed-in");
    let auth = check_gemini_auth_with(
        &signed_in.binary("agy"),
        AUTH_BUDGET,
        AuthState::disconnected(),
    );
    assert_eq!(auth.state, AuthStateKind::Connected);
    assert_eq!(auth.identity.as_deref(), Some(EMAIL));

    let signed_out = FakeCli::stage("agy-signed-out");
    let auth = check_gemini_auth_with(
        &signed_out.binary("agy"),
        AUTH_BUDGET,
        AuthState::connected(Some(EMAIL.into()), None),
    );
    assert_eq!(auth.state, AuthStateKind::Disconnected);
}

#[test]
fn gemini_keeps_what_the_mac_knows_when_its_status_is_not_understood() {
    let fake = FakeCli::stage("agy-odd");
    let auth = check_gemini_auth_with(
        &fake.binary("agy"),
        AUTH_BUDGET,
        AuthState::connected(Some(EMAIL.into()), None),
    );
    assert_eq!(auth.state, AuthStateKind::Connected);
}

#[test]
fn an_old_gemini_is_never_sent_a_sign_in_command() {
    let fake = FakeCli::stage("ok");
    let binary = fake.binary("agy");

    let known = check_gemini_auth_with(
        &binary,
        AUTH_BUDGET,
        AuthState::connected(Some(EMAIL.into()), None),
    );
    let unknown = check_gemini_auth_with(&binary, AUTH_BUDGET, AuthState::disconnected());

    assert_eq!(known.state, AuthStateKind::Connected);
    assert_eq!(unknown.state, AuthStateKind::Disconnected);
    assert_eq!(
        unknown.reason,
        Some(AuthReason::CliTooOld {
            version: Some("1.1.9".into()),
            minimum: GEMINI_LOGIN_MIN_VERSION.into(),
        })
    );
    assert!(!std::path::Path::new(&binary)
        .with_file_name("agy-calls.txt")
        .exists());
}

#[test]
fn an_end_date_is_kept_only_when_it_is_a_day() {
    assert!(is_a_day("2027-01-12"));
    assert!(is_a_day("2027-01-12T09:00:00Z"));
    assert!(!is_a_day("soon"));
    assert!(!is_a_day("20270112T09"));
}
