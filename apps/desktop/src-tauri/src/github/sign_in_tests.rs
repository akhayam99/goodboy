use super::*;

const FROM_2_40: &str = "! First copy your one-time code: WDJB-MJHT\n";
const FROM_2_102: &str = "! First copy your one-time code: 7F3A-9K2C\nOpen this URL to continue in your web browser: https://github.com/login/device\n";

#[cfg(unix)]
fn tool(body: &str) -> Command {
    let mut command = Command::new("/bin/sh");
    command.args(["-c", body]);
    command
}

#[test]
fn the_code_is_read_from_the_words_of_two_versions() {
    let first = |text: &str| text.lines().find_map(code_in);
    assert_eq!(first(FROM_2_40).as_deref(), Some("WDJB-MJHT"));
    assert_eq!(first(FROM_2_102).as_deref(), Some("7F3A-9K2C"));
    assert_eq!(first("Open https://github.com/login/device"), None);
    assert_eq!(first("Run it one-time only"), None);
}

#[test]
fn every_end_has_a_name() {
    let end = |text: &str| outcome_of(Some(1), &[text.to_string()]);
    assert_eq!(outcome_of(Some(0), &[]), SignInOutcome::Done);
    assert_eq!(
        end("the code expired (expired_token)"),
        SignInOutcome::Expired
    );
    assert_eq!(end("denied (access_denied)"), SignInOutcome::Denied);
    assert_eq!(
        end("error refreshing credentials for robin-hale, received credentials for dana-r"),
        SignInOutcome::OtherAccount
    );
    assert_eq!(end("dial tcp: no such host"), SignInOutcome::NoAnswer);
    assert_eq!(end("something else"), SignInOutcome::Failed);
}

#[test]
fn only_a_known_right_is_asked_for() {
    assert!(checked_right(Some("workflow".to_string())).is_ok());
    assert!(checked_right(Some("repo".to_string())).is_ok());
    assert!(checked_right(None).is_ok());
    assert!(checked_right(Some("delete_repo".to_string())).is_err());
}

#[test]
fn the_sign_in_never_asks_git_to_change_and_ignores_a_token_of_the_shell() {
    let command = sign_in_command("gh", None);
    let args: Vec<_> = command.get_args().filter_map(|arg| arg.to_str()).collect();
    assert!(args.contains(&"--web") && args.contains(&"--skip-ssh-key"));
    let envs: Vec<_> = command.get_envs().collect();
    for name in ["GH_TOKEN", "GITHUB_TOKEN"] {
        assert!(envs
            .iter()
            .any(|(key, value)| *key == name && value.is_none()));
    }
}

#[cfg(unix)]
#[test]
fn a_sign_in_gives_its_code_at_once_and_its_end_later() {
    let desk = Arc::new(SignInDesk::default());
    let code = desk
        .start(tool(
            "echo '! First copy your one-time code: WDJB-MJHT' >&2; sleep 0.2",
        ))
        .unwrap();

    assert_eq!(code.code, "WDJB-MJHT");
    assert!(!code.is_shared);
    assert_eq!(desk.wait(&code.run_id), SignInOutcome::Done);
}

#[cfg(unix)]
#[test]
fn a_second_window_follows_the_same_sign_in_and_can_leave_alone() {
    let desk = Arc::new(SignInDesk::default());
    let body = "echo 'code: WDJB-MJHT' >&2; sleep 30";
    let first = desk.start(tool(body)).unwrap();
    let second = desk.start(tool("exit 1")).unwrap();
    assert!(second.is_shared);
    assert_eq!(second.run_id, first.run_id);

    desk.release(&second.run_id);
    assert!(desk.locked().as_ref().unwrap().outcome.is_none());
    desk.release(&first.run_id);
    assert_eq!(desk.wait(&first.run_id), SignInOutcome::Cancelled);
}

#[cfg(unix)]
#[test]
fn a_tool_that_ends_without_a_code_is_an_error_and_a_new_try_starts_clean() {
    let desk = Arc::new(SignInDesk::default());
    assert!(matches!(
        desk.start(tool("echo 'dial tcp' >&2; exit 1")),
        Err(GithubError::SignIn)
    ));
    let again = desk.start(tool("echo 'code: WDJB-MJHT' >&2")).unwrap();
    assert_eq!(desk.wait(&again.run_id), SignInOutcome::Done);
}
