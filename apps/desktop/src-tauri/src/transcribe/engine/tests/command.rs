use std::sync::mpsc::channel;
use std::time::Duration;

use super::*;
use crate::transcribe::engine::CommandFault;
use crate::voice::types::Unheard;
use crate::voice::whisper::hear;

pub(super) const HELD_WINDOW: usize = 100;
const QUEUED_WINDOW: usize = 200;

fn said(text: &str) -> CommandReply {
    CommandReply {
        text: text.to_string(),
        language: Some("it".to_string()),
        language_probability: 0.9,
        settled: None,
    }
}

fn phrase(samples: usize, is_partial: bool) -> CommandRequest {
    CommandRequest {
        samples: vec![0.2; samples],
        language: "auto".to_string(),
        vocabulary: vec!["ledger-core".to_string(), "notify-relay".to_string()],
        words: Default::default(),
        offered: Vec::new(),
        settled: None,
        is_partial,
    }
}

fn meeting(samples: usize) -> AudioWindow {
    AudioWindow {
        channel: Channel::Mic,
        start_ms: 30_000,
        samples: vec![0.1; samples],
    }
}

fn queue_commands(rig: &Rig, replies: Vec<Result<CommandReply, LinkError>>) {
    rig.seen.commands.lock().expect("lock").extend(replies);
}

fn wait_until(is_met: impl Fn() -> bool) {
    for _ in 0..3_000 {
        if is_met() {
            return;
        }
        std::thread::sleep(Duration::from_millis(2));
    }
    panic!("the condition was never met");
}

fn order_of(rig: &Rig) -> Vec<String> {
    rig.seen.order.lock().expect("lock").clone()
}

#[test]
fn a_command_goes_to_the_helper_with_its_language_vocabulary_and_samples() {
    let rig = rig(vec![script(vec![])]);
    queue_commands(&rig, vec![Ok(said("apri il calendario"))]);
    let reply = rig
        .engine
        .transcribe_command(phrase(4_800, false))
        .expect("reply");
    assert_eq!(reply, said("apri il calendario"));
    let log = rig.seen.command_log.lock().expect("lock").clone();
    assert_eq!(log, vec![phrase(4_800, false)]);
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 1);
}

#[test]
fn a_command_reuses_the_helper_a_meeting_window_started() {
    let rig = rig(vec![script(vec![Ok(heard("ciao"))])]);
    queue_commands(&rig, vec![Ok(said("stop"))]);
    assert_eq!(texts(rig.engine.transcribe(&window())), ["ciao"]);
    rig.engine
        .transcribe_command(phrase(1_600, false))
        .expect("reply");
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 1);
}

#[test]
fn a_command_never_changes_the_language_a_meeting_heard() {
    let rig = rig(vec![script(vec![])]);
    queue_commands(&rig, vec![Ok(said("apri il calendario"))]);
    rig.engine
        .transcribe_command(phrase(1_600, false))
        .expect("reply");
    assert_eq!(rig.engine.take_language(), None);
}

#[test]
fn a_missing_helper_refuses_a_command_without_starting_anything() {
    let rig = rig_with(false, vec![script(vec![])]);
    assert_eq!(
        rig.engine.transcribe_command(phrase(1_600, false)),
        Err(CommandFault::NotReady)
    );
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 0);
}

#[test]
fn a_helper_killed_during_a_command_restarts_and_replays_the_same_phrase() {
    let rig = rig(vec![script(vec![]), script(vec![])]);
    queue_commands(
        &rig,
        vec![
            Err(LinkError::Gone("killed".to_string())),
            Ok(said("replayed")),
        ],
    );
    let reply = rig
        .engine
        .transcribe_command(phrase(3_200, false))
        .expect("reply");
    assert_eq!(reply.text, "replayed");
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 2);
    let log = rig.seen.command_log.lock().expect("lock").clone();
    assert_eq!(log.len(), 2);
    assert_eq!(log[0], log[1]);
}

#[test]
fn a_refused_command_reports_the_engine_message_and_keeps_the_helper() {
    let rig = rig(vec![script(vec![])]);
    queue_commands(
        &rig,
        vec![Err(LinkError::Refused {
            reason: FailureReason::Decode,
            message: "the decoder tripped".to_string(),
        })],
    );
    let fault = rig
        .engine
        .transcribe_command(phrase(1_600, false))
        .expect_err("fault");
    assert_eq!(
        fault,
        CommandFault::Failed("Speech engine stopped: the decoder tripped".to_string())
    );
    assert_eq!(rig.seen.launches.load(Ordering::SeqCst), 1);
}

#[test]
fn a_command_runs_before_queued_meeting_windows_and_never_cuts_in_on_a_decode() {
    let rig = rig(vec![script(vec![Ok(heard("one")), Ok(heard("two"))])]);
    queue_commands(&rig, vec![Ok(said("stop"))]);
    let (release, hold) = channel();
    *rig.seen.hold.lock().expect("lock") = Some(hold);
    std::thread::scope(|scope| {
        let first = scope.spawn(|| rig.engine.transcribe(&meeting(HELD_WINDOW)));
        wait_until(|| order_of(&rig) == ["meeting:100"]);
        let second = scope.spawn(|| rig.engine.transcribe(&meeting(QUEUED_WINDOW)));
        wait_until(|| rig.engine.turnstile.waiting() == 1);
        let command = scope.spawn(|| rig.engine.transcribe_command(phrase(1_600, false)));
        wait_until(|| rig.engine.turnstile.waiting() == 2);
        assert_eq!(order_of(&rig), ["meeting:100"]);
        release.send(()).expect("release");
        assert_eq!(texts(first.join().expect("join")), ["one"]);
        assert_eq!(command.join().expect("join").expect("reply").text, "stop");
        assert_eq!(texts(second.join().expect("join")), ["two"]);
    });
    assert_eq!(order_of(&rig), ["meeting:100", "command", "meeting:200"]);
}

#[test]
fn a_newer_partial_drops_the_stale_one_that_never_reached_the_helper() {
    let rig = rig(vec![script(vec![Ok(heard("one"))])]);
    queue_commands(&rig, vec![Ok(said("apri il"))]);
    let (release, hold) = channel();
    *rig.seen.hold.lock().expect("lock") = Some(hold);
    std::thread::scope(|scope| {
        let first = scope.spawn(|| rig.engine.transcribe(&meeting(HELD_WINDOW)));
        wait_until(|| order_of(&rig) == ["meeting:100"]);
        let stale = scope.spawn(|| rig.engine.transcribe_command(phrase(1_000, true)));
        wait_until(|| rig.engine.turnstile.waiting() == 1);
        let fresh = scope.spawn(|| rig.engine.transcribe_command(phrase(2_000, true)));
        assert_eq!(stale.join().expect("join"), Err(CommandFault::Superseded));
        wait_until(|| rig.engine.turnstile.waiting() == 1);
        release.send(()).expect("release");
        assert_eq!(texts(first.join().expect("join")), ["one"]);
        assert_eq!(fresh.join().expect("join").expect("reply").text, "apri il");
    });
    let log = rig.seen.command_log.lock().expect("lock").clone();
    assert_eq!(log, vec![phrase(2_000, true)]);
}

#[test]
fn a_final_phrase_drops_the_partial_waiting_before_it_and_is_answered() {
    let rig = rig(vec![script(vec![Ok(heard("one"))])]);
    queue_commands(&rig, vec![Ok(said("apri il calendario"))]);
    let (release, hold) = channel();
    *rig.seen.hold.lock().expect("lock") = Some(hold);
    std::thread::scope(|scope| {
        let first = scope.spawn(|| rig.engine.transcribe(&meeting(HELD_WINDOW)));
        wait_until(|| order_of(&rig) == ["meeting:100"]);
        let partial = scope.spawn(|| rig.engine.transcribe_command(phrase(1_000, true)));
        wait_until(|| rig.engine.turnstile.waiting() == 1);
        let last = scope.spawn(|| rig.engine.transcribe_command(phrase(3_000, false)));
        assert_eq!(partial.join().expect("join"), Err(CommandFault::Superseded));
        wait_until(|| rig.engine.turnstile.waiting() == 1);
        release.send(()).expect("release");
        first.join().expect("join").expect("window");
        assert_eq!(
            last.join().expect("join").expect("reply").text,
            "apri il calendario"
        );
    });
}

#[test]
fn a_voice_capture_during_a_meeting_leaves_the_meeting_pipeline_untouched() {
    let rig = rig(vec![script(vec![Ok(heard("ciao")), Ok(heard("a tutti"))])]);
    queue_commands(&rig, vec![Ok(said(" apri il calendario "))]);
    let window_size = window().samples.len();
    assert_eq!(texts(rig.engine.transcribe(&window())), ["ciao"]);
    let spoken = hear(&rig.engine, phrase(1_600, false)).expect("spoken");
    assert_eq!(spoken.text, "apri il calendario");
    assert_eq!(spoken.language.as_deref(), Some("it"));
    assert_eq!(texts(rig.engine.transcribe(&window())), ["a tutti"]);
    assert_eq!(
        order_of(&rig),
        vec![
            format!("meeting:{window_size}"),
            "command".to_string(),
            format!("meeting:{window_size}"),
        ]
    );
    assert_eq!(rig.seen.windows.lock().expect("lock").len(), 2);
    assert_eq!(rig.engine.take_language().as_deref(), Some("it"));
}

#[test]
fn a_voice_phrase_without_an_engine_reports_a_plain_line() {
    let missing = rig_with(false, vec![script(vec![])]);
    assert_eq!(
        hear(&missing.engine, phrase(1_600, false)),
        Err(Unheard::Failed(
            "speech to text is not ready yet".to_string()
        ))
    );
}
