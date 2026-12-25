use std::path::PathBuf;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::mpsc::{channel, Receiver};
use std::sync::Arc;
use std::time::Duration;

use super::{Ears, Heard, Launcher, Line, ProcessLauncher};
use crate::proc::engine_helper::HelperCommand;
use crate::speak::wire::{DoneReason, FailureReason, Request, Response};

const FAKE_HELPER: &str = r#"
binmode STDIN; binmode STDOUT; $| = 1;
sub rd { my $n = shift; my $b = ''; while (length($b) < $n) { my $r = read(STDIN, $b, $n - length($b), length($b)); return undef unless $r; } return $b; }
sub reply { my $j = shift; print STDOUT pack('V', length($j)) . $j; }
sub audio { my ($id, $seq) = @_; reply(qq({"kind":"audio","id":$id,"sequence":$seq,"sample_count":4})); print STDOUT pack('f<4', 0.5, 0.5, 0.5, 0.5); }
while (defined(my $h = rd(4))) {
  my $json = rd(unpack('V', $h));
  my ($id) = $json =~ /"id":(\d+)/;
  if ($json =~ /"kind":"load"/) {
    if ($json =~ /corrupt/) { reply(qq({"kind":"failed","id":$id,"reason":"bad_model","message":"the weights are truncated"})); }
    else { reply(qq({"kind":"loaded","id":$id})); }
  } elsif ($json =~ /"kind":"say"/) {
    if ($json =~ /"text":"crash"/) { audio($id, 0); exit 3; }
    audio($id, 0); audio($id, 1);
    reply(qq({"kind":"done","id":$id,"pieces":2,"duration_ms":160,"reason":"finished"}));
  } elsif ($json =~ /"kind":"stop"/) {
    reply(qq({"kind":"done","id":$id,"pieces":0,"duration_ms":0,"reason":"stopped"}));
  }
}
"#;

fn launcher() -> ProcessLauncher {
    ProcessLauncher::new(HelperCommand {
        program: PathBuf::from("/usr/bin/perl"),
        args: vec!["-e".to_string(), FAKE_HELPER.to_string()],
    })
}

struct Rig {
    line: Box<dyn Line>,
    heard: Receiver<Heard>,
    waits: Arc<AtomicUsize>,
}

fn rig() -> Rig {
    let (sender, heard) = channel();
    let waits = Arc::new(AtomicUsize::new(0));
    let counted = Arc::clone(&waits);
    let line = launcher()
        .launch(Ears {
            deliver: Box::new(move |heard| sender.send(heard).is_ok()),
            wait_for_room: Box::new(move || {
                counted.fetch_add(1, Ordering::SeqCst);
            }),
        })
        .expect("launch");
    Rig { line, heard, waits }
}

fn next(rig: &Rig) -> Heard {
    rig.heard
        .recv_timeout(Duration::from_secs(10))
        .expect("the fake helper answers")
}

fn response(rig: &Rig) -> (Response, Vec<f32>) {
    match next(rig) {
        Heard::Frame(frame) => (frame.response, frame.samples),
        Heard::Closed => panic!("the helper closed"),
    }
}

fn load(path: &str) -> Request {
    Request::Load {
        id: 1,
        model_path: path.to_string(),
        tokenizer_path: "/models/tokenizer.json".to_string(),
        voice_path: "/models/giovanni.safetensors".to_string(),
    }
}

fn say(text: &str) -> Request {
    Request::Say {
        id: 2,
        language: "it".to_string(),
        text: text.to_string(),
    }
}

#[test]
fn a_line_comes_back_as_pieces_with_their_samples_and_then_done() {
    let mut rig = rig();
    rig.line
        .send(&load("/models/model.safetensors"))
        .expect("load");
    assert_eq!(response(&rig).0, Response::Loaded { id: 1 });
    rig.line.send(&say("Ciao da Harborline.")).expect("say");
    let (first, samples) = response(&rig);
    assert_eq!(
        first,
        Response::Audio {
            id: 2,
            sequence: 0,
            sample_count: 4
        }
    );
    assert_eq!(samples, vec![0.5; 4]);
    assert!(matches!(
        response(&rig).0,
        Response::Audio { sequence: 1, .. }
    ));
    assert_eq!(
        response(&rig).0,
        Response::Done {
            id: 2,
            pieces: 2,
            duration_ms: 160,
            reason: DoneReason::Finished
        }
    );
}

#[test]
fn the_reader_waits_for_room_before_every_frame() {
    let mut rig = rig();
    rig.line
        .send(&load("/models/model.safetensors"))
        .expect("load");
    response(&rig);
    rig.line.send(&say("Ciao.")).expect("say");
    for _ in 0..3 {
        response(&rig);
    }
    assert!(rig.waits.load(Ordering::SeqCst) >= 4);
}

#[test]
fn a_refused_model_is_a_frame_and_the_helper_stays_up() {
    let mut rig = rig();
    rig.line.send(&load("/models/corrupt.bin")).expect("load");
    let (refusal, _) = response(&rig);
    assert!(matches!(
        refusal,
        Response::Failed {
            reason: FailureReason::BadModel,
            ..
        }
    ));
    rig.line.send(&Request::Stop { id: 9 }).expect("stop");
    assert!(matches!(response(&rig).0, Response::Done { id: 9, .. }));
}

#[test]
fn a_helper_that_dies_mid_line_closes_after_what_it_sent() {
    let mut rig = rig();
    rig.line.send(&say("crash")).expect("say");
    assert!(matches!(response(&rig).0, Response::Audio { .. }));
    assert!(matches!(next(&rig), Heard::Closed));
}

#[test]
fn dropping_the_line_ends_the_helper_and_closes_the_reader() {
    let rig = rig();
    let Rig { line, heard, .. } = rig;
    drop(line);
    let closed = heard.recv_timeout(Duration::from_secs(10)).expect("closed");
    assert!(matches!(closed, Heard::Closed));
}

#[test]
fn a_missing_helper_is_not_present_and_does_not_launch() {
    let missing = ProcessLauncher::new(HelperCommand {
        program: PathBuf::from("/nonexistent/goodboy-speak"),
        args: Vec::new(),
    });
    assert!(!missing.is_present());
    let launched = missing.launch(Ears {
        deliver: Box::new(|_| true),
        wait_for_room: Box::new(|| {}),
    });
    assert!(launched.is_err());
}
