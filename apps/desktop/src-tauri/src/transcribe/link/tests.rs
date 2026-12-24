use std::path::{Path, PathBuf};
use std::time::Duration;

use super::{CommandRequest, HelperLauncher, LinkError, ProcessLauncher};
use crate::meeting_recorder::capture::Channel;
use crate::meeting_recorder::engine::AudioWindow;
use crate::proc::engine_helper::HelperCommand;
use crate::transcribe::wire::FailureReason;

const FAKE_HELPER: &str = r#"
binmode STDIN; binmode STDOUT; $| = 1;
sub rd { my $n = shift; my $b = ''; while (length($b) < $n) { my $r = read(STDIN, $b, $n - length($b), length($b)); return undef unless $r; } return $b; }
sub reply { my $j = shift; print STDOUT pack('V', length($j)) . $j; }
while (defined(my $h = rd(4))) {
  my $json = rd(unpack('V', $h));
  my ($id) = $json =~ /"id":(\d+)/;
  if ($json =~ /"kind":"load"/) {
    if ($json =~ /corrupt/) { reply(qq({"kind":"failed","id":$id,"reason":"bad_model","message":"the model is truncated"})); }
    else { reply(qq({"kind":"loaded","id":$id,"model":"ggml-fake.bin"})); }
  } elsif ($json =~ /"kind":"load_speaker"/) {
    if ($json =~ /corrupt/) { reply(qq({"kind":"failed","id":$id,"reason":"bad_model","message":"not an onnx file"})); }
    else { reply(qq({"kind":"speaker_loaded","id":$id,"model":"voxceleb_fake.onnx"})); }
  } elsif ($json =~ /"kind":"turns"/) {
    reply(qq({"kind":"turns","id":$id,"turns":[{"start_ms":0,"end_ms":21000,"speaker":0},{"start_ms":21000,"end_ms":40000,"speaker":1}],"room":[{"start_ms":50000,"end_ms":58000,"speaker":0}]}));
  } elsif ($json =~ /"kind":"command"/) {
    my ($n) = $json =~ /"sample_count":(\d+)/;
    rd($n * 4);
    if ($json =~ /"language":"crash"/) { exit 3; }
    if ($json =~ /"language":"hang"/) { sleep 30; }
    if ($json =~ /"language":"stale"/) { reply(qq({"kind":"command_text","id":0,"text":"late answer","language":"it","language_probability":1.0})); }
    my $heard = ($json =~ /"is_partial":true/) ? "apri il" : "apri il calendario";
    my ($vocab) = $json =~ /"vocabulary":\["([^"]*)"/;
    $heard .= " $vocab" if defined $vocab;
    reply(qq({"kind":"command_text","id":$id,"text":"$heard","language":"it","language_probability":0.9,"settled":"it"}));
  } elsif ($json =~ /"kind":"transcribe"/) {
    my ($n) = $json =~ /"sample_count":(\d+)/;
    rd($n * 4);
    if ($json =~ /"language":"crash"/) { exit 3; }
    if ($json =~ /"language":"hang"/) { sleep 30; }
    reply(qq({"kind":"utterances","id":$id,"language":"it","utterances":[{"start_ms":0,"end_ms":500,"text":"ciao da Harborline"}]}));
  }
}
"#;

fn launcher() -> ProcessLauncher {
    ProcessLauncher::new(HelperCommand {
        program: PathBuf::from("/usr/bin/perl"),
        args: vec!["-e".to_string(), FAKE_HELPER.to_string()],
    })
    .with_timeouts(Duration::from_millis(600), Duration::from_secs(10))
}

fn window() -> AudioWindow {
    AudioWindow {
        channel: Channel::Mic,
        start_ms: 0,
        samples: vec![0.1; 1_600],
    }
}

#[test]
fn a_loaded_helper_answers_a_window_with_its_utterances() {
    let mut link = launcher().launch().expect("launch");
    link.load(Path::new("/models/ggml-fake.bin")).expect("load");
    let reply = link.transcribe(&window(), "it").expect("transcribe");
    assert_eq!(reply.language.as_deref(), Some("it"));
    assert_eq!(reply.utterances.len(), 1);
    assert_eq!(reply.utterances[0].text, "ciao da Harborline");
}

fn phrase(language: &str, vocabulary: &[&str], is_partial: bool) -> CommandRequest {
    CommandRequest {
        samples: vec![0.1; 1_600],
        language: language.to_string(),
        vocabulary: vocabulary.iter().map(|word| word.to_string()).collect(),
        words: Default::default(),
        offered: Vec::new(),
        settled: None,
        is_partial,
    }
}

#[test]
fn a_command_comes_back_as_text_language_and_probability() {
    let mut link = launcher().launch().expect("launch");
    link.load(Path::new("/models/ggml-fake.bin")).expect("load");
    let reply = link
        .command(&phrase("auto", &["ledger-core"], false))
        .expect("command");
    assert_eq!(reply.text, "apri il calendario ledger-core");
    assert_eq!(reply.language.as_deref(), Some("it"));
    assert_eq!(reply.language_probability, 0.9);
    assert_eq!(reply.settled.as_deref(), Some("it"));
}

#[test]
fn a_partial_is_flagged_on_the_wire() {
    let mut link = launcher().launch().expect("launch");
    link.load(Path::new("/models/ggml-fake.bin")).expect("load");
    let reply = link.command(&phrase("it", &[], true)).expect("command");
    assert_eq!(reply.text, "apri il");
}

#[test]
fn a_late_answer_for_an_older_request_is_dropped_by_its_id() {
    let mut link = launcher().launch().expect("launch");
    link.load(Path::new("/models/ggml-fake.bin")).expect("load");
    let reply = link.command(&phrase("stale", &[], true)).expect("command");
    assert_eq!(reply.text, "apri il");
    let next = link.command(&phrase("it", &[], false)).expect("command");
    assert_eq!(next.text, "apri il calendario");
}

#[test]
fn a_helper_that_dies_on_a_command_is_reported_gone() {
    let mut link = launcher().launch().expect("launch");
    link.load(Path::new("/models/ggml-fake.bin")).expect("load");
    let error = link
        .command(&phrase("crash", &[], false))
        .expect_err("gone");
    assert!(matches!(error, LinkError::Gone(_)));
}

#[test]
fn a_command_that_hangs_times_out_as_gone() {
    let mut link = launcher().launch().expect("launch");
    link.load(Path::new("/models/ggml-fake.bin")).expect("load");
    let error = link.command(&phrase("hang", &[], false)).expect_err("gone");
    assert!(matches!(error, LinkError::Gone(_)));
}

#[test]
fn several_windows_in_a_row_keep_their_own_answers() {
    let mut link = launcher().launch().expect("launch");
    link.load(Path::new("/models/ggml-fake.bin")).expect("load");
    for _ in 0..3 {
        let reply = link.transcribe(&window(), "it").expect("transcribe");
        assert_eq!(reply.utterances.len(), 1);
    }
}

#[test]
fn a_damaged_model_is_refused_with_its_reason() {
    let mut link = launcher().launch().expect("launch");
    let error = link
        .load(Path::new("/models/corrupt.bin"))
        .expect_err("refused");
    assert_eq!(
        error,
        LinkError::Refused {
            reason: FailureReason::BadModel,
            message: "the model is truncated".to_string()
        }
    );
}

#[test]
fn a_loaded_speaker_model_gives_turns_on_request() {
    let mut link = launcher().launch().expect("launch");
    link.load_speaker(Path::new("/models/voxceleb_fake.onnx"), true)
        .expect("load speaker");
    let heard = link.turns().expect("turns");
    let turns = heard.turns;
    assert_eq!(turns.len(), 2);
    assert_eq!(turns[1].speaker, 1);
    assert_eq!(turns[1].start_ms, 21_000);
    assert_eq!(heard.room.len(), 1);
    assert_eq!(heard.room[0].start_ms, 50_000);
}

#[test]
fn a_damaged_speaker_model_is_refused_with_its_reason() {
    let mut link = launcher().launch().expect("launch");
    let error = link
        .load_speaker(Path::new("/models/corrupt.onnx"), false)
        .expect_err("refused");
    assert_eq!(
        error,
        LinkError::Refused {
            reason: FailureReason::BadModel,
            message: "not an onnx file".to_string()
        }
    );
}

#[test]
fn a_link_that_cannot_tell_speakers_apart_says_unsupported() {
    struct Plain;
    impl super::HelperLink for Plain {
        fn load(&mut self, _: &Path) -> Result<(), LinkError> {
            Ok(())
        }
        fn transcribe(&mut self, _: &AudioWindow, _: &str) -> Result<super::Reply, LinkError> {
            Err(LinkError::Gone("none".to_string()))
        }
    }
    let error = super::HelperLink::turns(&mut Plain).expect_err("unsupported");
    assert!(matches!(
        error,
        LinkError::Refused {
            reason: FailureReason::Unsupported,
            ..
        }
    ));
}

#[test]
fn a_helper_that_dies_mid_window_reports_gone() {
    let mut link = launcher().launch().expect("launch");
    link.load(Path::new("/models/ggml-fake.bin")).expect("load");
    let error = link.transcribe(&window(), "crash").expect_err("gone");
    assert!(matches!(error, LinkError::Gone(_)));
}

#[test]
fn a_helper_that_stops_answering_is_stopped_and_reported_gone() {
    let mut link = launcher().launch().expect("launch");
    link.load(Path::new("/models/ggml-fake.bin")).expect("load");
    let error = link.transcribe(&window(), "hang").expect_err("gone");
    assert!(matches!(error, LinkError::Gone(_)));
    let later = link.transcribe(&window(), "it").expect_err("stays gone");
    assert!(matches!(later, LinkError::Gone(_)));
}

#[test]
fn a_missing_helper_program_is_gone_and_not_present() {
    let missing = ProcessLauncher::new(HelperCommand {
        program: PathBuf::from("/nonexistent/goodboy-transcribe"),
        args: Vec::new(),
    });
    assert!(!missing.is_present());
    assert!(matches!(missing.launch(), Err(LinkError::Gone(_))));
}

#[test]
fn a_present_helper_program_is_reported_present() {
    assert!(launcher().is_present());
}

fn path_from(name: &str) -> Option<PathBuf> {
    std::env::var_os(name).map(PathBuf::from)
}

#[test]
#[ignore = "needs GOODBOY_E2E_HELPER and GOODBOY_E2E_MODEL, a built helper and a ggml model"]
fn the_real_helper_loads_a_real_model_and_answers_a_window() {
    let (Some(helper), Some(model)) = (
        path_from("GOODBOY_E2E_HELPER"),
        path_from("GOODBOY_E2E_MODEL"),
    ) else {
        return;
    };
    let launcher = ProcessLauncher::new(HelperCommand {
        program: helper,
        args: Vec::new(),
    });
    let mut link = launcher.launch().expect("launch");
    link.load(&model).expect("the real model loads");
    let samples: Vec<f32> = (0..16_000 * 6)
        .map(|index| 0.3 * (index as f32 * 2.0 * std::f32::consts::PI * 220.0 / 16_000.0).sin())
        .collect();
    let reply = link
        .transcribe(
            &AudioWindow {
                channel: Channel::Mic,
                start_ms: 0,
                samples,
            },
            "en",
        )
        .expect("the real helper answers");
    assert!(reply.utterances.len() <= 4);
}
