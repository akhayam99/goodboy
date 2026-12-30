use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

use super::calls::ReplyNote;
use super::core::{
    Core, Mic, MicWatch, Msg, Ports, Post, Remote, ReplyEvents, ReplyState, Said, VoiceFault,
    VoicePaths, Voices,
};
use super::link::ProcessLauncher;
use super::output::{DeviceFault, Lost, Opened, Output};
use super::player::{Format, Player};
use super::silence::Silence;
use super::wire::SAMPLE_RATE;
use super::{run, support_of, Support, VoiceReply};
use crate::proc::engine_helper::HelperCommand;
use crate::speak::voices::VoiceStore;
use crate::util::wire_shape::assert_wire_value;
use crate::util::MessageError;

const MONO: Format = Format {
    channels: 1,
    rate: SAMPLE_RATE,
};
const PULL_FRAMES: usize = 480;
const PULL_TIME: Duration = Duration::from_millis(20);
const PATIENCE: Duration = Duration::from_secs(120);

#[cfg(unix)]
const FAKE_HELPER: &str = r#"
binmode STDIN; binmode STDOUT; $| = 1;
sub rd { my $n = shift; my $b = ''; while (length($b) < $n) { my $r = read(STDIN, $b, $n - length($b), length($b)); return undef unless $r; } return $b; }
sub reply { my $j = shift; print STDOUT pack('V', length($j)) . $j; }
sub audio { my ($id, $seq) = @_; reply(qq({"kind":"audio","id":$id,"sequence":$seq,"sample_count":1920})); print STDOUT pack('f<1920', (0.25) x 1920); }
while (defined(my $h = rd(4))) {
  my $json = rd(unpack('V', $h));
  my ($id) = $json =~ /"id":(\d+)/;
  if ($json =~ /"kind":"load"/) { reply(qq({"kind":"loaded","id":$id})); }
  elsif ($json =~ /"kind":"say"/) {
    my $pieces = ($json =~ /"text":"long"/) ? 400 : 5;
    audio($id, $_) for (0 .. $pieces - 1);
    reply(qq({"kind":"done","id":$id,"pieces":$pieces,"duration_ms":400,"reason":"finished"}));
  }
}
"#;

#[test]
fn only_a_mac_with_apple_silicon_is_supported() {
    assert_eq!(support_of("macos", "aarch64", true), Support::Supported);
    assert_eq!(support_of("macos", "x86_64", true), Support::Unsupported);
    assert_eq!(support_of("linux", "aarch64", true), Support::Unsupported);
    assert_eq!(support_of("windows", "x86_64", true), Support::Unsupported);
}

#[test]
fn a_macos_that_cannot_say_who_uses_the_mic_gets_no_voice_it_could_never_hear() {
    assert_eq!(support_of("macos", "aarch64", false), Support::Unsupported);
}

#[test]
fn the_status_says_which_app_kept_the_last_answer_silent() {
    let reply = unsupported();
    reply.silence.note(&Mic::Taken {
        app: Some("Acme Dictate".to_string()),
    });
    assert_wire_value(
        &reply.status(),
        serde_json::json!({
            "support": "unsupported",
            "voices": [],
            "silence": { "app": "Acme Dictate", "isRecording": false }
        }),
    );
    reply.silence.note(&Mic::Recording);
    assert_wire_value(
        &reply.status(),
        serde_json::json!({
            "support": "unsupported",
            "voices": [],
            "silence": { "app": null, "isRecording": true }
        }),
    );
}

fn unsupported() -> VoiceReply {
    VoiceReply {
        remote: None,
        voices: VoiceStore::default(),
        silence: Arc::default(),
    }
}

fn line(text: &str) -> Said {
    Said {
        window_label: "main".to_string(),
        reply_id: "r1".to_string(),
        language: "it".to_string(),
        text: text.to_string(),
        is_ask: false,
    }
}

#[test]
fn an_unsupported_system_says_so_and_refuses_every_command() {
    let reply = unsupported();
    assert_wire_value(
        &reply.status(),
        serde_json::json!({ "support": "unsupported", "voices": [] }),
    );
    assert!(matches!(
        reply.speak(line("Ciao.")),
        Err(MessageError::Refused(_))
    ));
    assert!(matches!(
        reply.download(&["it".to_string()]),
        Err(MessageError::Refused(_))
    ));
    assert!(matches!(
        reply.cancel_downloads(),
        Err(MessageError::Refused(_))
    ));
    assert!(matches!(reply.remove("it"), Err(MessageError::Refused(_))));
    reply.stop("main");
    reply.shutdown();
}

struct Recorder(Sender<(String, ReplyState, Option<String>)>);

impl ReplyEvents for Recorder {
    fn state(
        &self,
        said: &Said,
        state: ReplyState,
        reason: Option<&str>,
        _note: Option<&ReplyNote>,
    ) {
        let _ = self
            .0
            .send((said.reply_id.clone(), state, reason.map(str::to_string)));
    }
}

struct Fixed(VoicePaths);

impl Voices for Fixed {
    fn paths(&self, _language: &str) -> Result<VoicePaths, VoiceFault> {
        Ok(self.0.clone())
    }

    fn report_damaged(&self, _language: &str) {}
}

struct FreeMic;

impl MicWatch for FreeMic {
    fn read(&self) -> Mic {
        Mic::Free
    }

    fn is_allowed_in_calls(&self) -> bool {
        false
    }

    fn is_listening(&self) -> bool {
        false
    }
}

struct Tape {
    samples: Arc<Mutex<Vec<f32>>>,
    pace: Duration,
}

struct Reel {
    is_closed: Arc<AtomicBool>,
}

impl Opened for Reel {
    fn device(&self) -> &str {
        "tape"
    }
}

impl Drop for Reel {
    fn drop(&mut self) {
        self.is_closed.store(true, Ordering::SeqCst);
    }
}

impl Output for Tape {
    fn default_device(&self) -> Option<String> {
        Some("tape".to_string())
    }

    fn is_on_speakers(&self) -> bool {
        false
    }

    fn open(&self, player: Arc<Player>, _on_lost: Lost) -> Result<Box<dyn Opened>, DeviceFault> {
        let is_closed = Arc::new(AtomicBool::new(false));
        let should_end = Arc::clone(&is_closed);
        let samples = Arc::clone(&self.samples);
        let pace = self.pace;
        std::thread::spawn(move || {
            let mut buffer = vec![0.0_f32; PULL_FRAMES];
            while !should_end.load(Ordering::SeqCst) {
                player.fill(&mut buffer, MONO, Duration::ZERO);
                samples.lock().expect("tape").extend_from_slice(&buffer);
                std::thread::sleep(pace);
            }
        });
        Ok(Box::new(Reel { is_closed }))
    }
}

struct Stage {
    remote: Remote,
    events: Receiver<(String, ReplyState, Option<String>)>,
    tape: Arc<Mutex<Vec<f32>>>,
    actor: JoinHandle<()>,
}

struct StageParams {
    helper: HelperCommand,
    paths: VoicePaths,
    pace: Duration,
}

fn stage(params: StageParams) -> Stage {
    let (sender, inbox) = channel();
    let post: Post = Arc::new(move |msg| sender.send(msg).is_ok());
    let notify = Arc::clone(&post);
    let player = Arc::new(Player::new(Box::new(move |played| {
        notify(Msg::Played(played));
    })));
    let (recorder, events) = channel();
    let tape = Arc::new(Mutex::new(Vec::new()));
    let ports = Ports {
        voices: Box::new(Fixed(params.paths)),
        events: Box::new(Recorder(recorder)),
        launcher: Arc::new(ProcessLauncher::new(params.helper)),
        output: Box::new(Tape {
            samples: Arc::clone(&tape),
            pace: params.pace,
        }),
        player: Arc::clone(&player),
        mic: Box::new(FreeMic),
        silence: Arc::new(Silence::default()),
        post: Arc::clone(&post),
    };
    let actor = std::thread::spawn(move || run(Core::new(ports), inbox));
    Stage {
        remote: Remote { player, post },
        events,
        tape,
        actor,
    }
}

impl Stage {
    fn next(&self) -> (String, ReplyState, Option<String>) {
        self.events.recv_timeout(PATIENCE).expect("a reply state")
    }

    fn close(self) -> Vec<f32> {
        self.remote.shutdown();
        self.actor.join().expect("the actor ends");
        let tape = self.tape.lock().expect("tape").clone();
        tape
    }
}

#[cfg(unix)]
fn fake_stage() -> Stage {
    stage(StageParams {
        helper: HelperCommand {
            program: PathBuf::from("/usr/bin/perl"),
            args: vec!["-e".to_string(), FAKE_HELPER.to_string()],
        },
        paths: VoicePaths {
            model: PathBuf::from("/models/model.safetensors"),
            tokenizer: PathBuf::from("/models/tokenizer.json"),
            voice: PathBuf::from("/models/giovanni.safetensors"),
        },
        pace: Duration::from_millis(1),
    })
}

#[cfg(unix)]
#[test]
fn a_line_through_a_real_process_is_loading_then_speaking_then_finished() {
    let stage = fake_stage();
    assert!(stage.remote.speak(line("Ciao da Harborline.")));
    assert_eq!(stage.next().1, ReplyState::Loading);
    assert_eq!(stage.next().1, ReplyState::Speaking);
    assert_eq!(stage.next(), ("r1".to_string(), ReplyState::Finished, None));
    let tape = stage.close();
    let voiced = tape.iter().filter(|sample| **sample != 0.0).count();
    assert_eq!(voiced, 5 * 1_920);
    assert!(tape.iter().all(|sample| *sample == 0.0 || *sample == 0.25));
}

#[cfg(unix)]
#[test]
fn a_stop_on_a_long_line_through_a_real_process_ends_it_as_stopped() {
    let stage = fake_stage();
    stage.remote.speak(line("long"));
    assert_eq!(stage.next().1, ReplyState::Loading);
    assert_eq!(stage.next().1, ReplyState::Speaking);
    let asked = Instant::now();
    stage.remote.stop("main");
    assert_eq!(stage.next().1, ReplyState::Stopped);
    assert!(asked.elapsed() < Duration::from_secs(5));
    stage.remote.speak(line("Ciao."));
    assert_eq!(stage.next().1, ReplyState::Loading);
    assert_eq!(stage.next().1, ReplyState::Speaking);
    assert_eq!(stage.next().1, ReplyState::Finished);
    stage.close();
}

fn wav_of(samples: &[f32]) -> Vec<u8> {
    let data_bytes = (samples.len() * 2) as u32;
    let mut wav = Vec::with_capacity(44 + samples.len() * 2);
    wav.extend_from_slice(b"RIFF");
    wav.extend_from_slice(&(36 + data_bytes).to_le_bytes());
    wav.extend_from_slice(b"WAVEfmt ");
    wav.extend_from_slice(&16_u32.to_le_bytes());
    wav.extend_from_slice(&1_u16.to_le_bytes());
    wav.extend_from_slice(&1_u16.to_le_bytes());
    wav.extend_from_slice(&SAMPLE_RATE.to_le_bytes());
    wav.extend_from_slice(&(SAMPLE_RATE * 2).to_le_bytes());
    wav.extend_from_slice(&2_u16.to_le_bytes());
    wav.extend_from_slice(&16_u16.to_le_bytes());
    wav.extend_from_slice(b"data");
    wav.extend_from_slice(&data_bytes.to_le_bytes());
    for sample in samples {
        let value = (sample.clamp(-1.0, 1.0) * f32::from(i16::MAX)) as i16;
        wav.extend_from_slice(&value.to_le_bytes());
    }
    wav
}

fn gaps_in(voiced: &[f32]) -> usize {
    let mut gaps = 0;
    let mut run = 0;
    for sample in voiced {
        if *sample != 0.0 {
            run = 0;
            continue;
        }
        run += 1;
        if run == PULL_FRAMES / 4 {
            gaps += 1;
        }
    }
    gaps
}

fn path_from(variable: &str) -> PathBuf {
    let value = std::env::var_os(variable);
    PathBuf::from(value.unwrap_or_else(|| panic!("set {variable} to run this check")))
}

#[test]
#[ignore = "needs the real helper and the voice files, named by GOODBOY_SPEAK_* variables"]
fn the_real_helper_speaks_to_a_file_at_the_pace_of_a_device() {
    let lines = [
        "Ho fatto il rebase su main, nessun conflitto.",
        "La pull request di payments-api \u{e8} verde: l'ho unita. Poi ho aperto la #2918 per notify-relay.",
    ];
    let out = path_from("GOODBOY_SPEAK_OUT");
    let stage = stage(StageParams {
        helper: HelperCommand {
            program: path_from("GOODBOY_SPEAK_HELPER"),
            args: Vec::new(),
        },
        paths: VoicePaths {
            model: path_from("GOODBOY_SPEAK_MODEL"),
            tokenizer: path_from("GOODBOY_SPEAK_TOKENIZER"),
            voice: path_from("GOODBOY_SPEAK_VOICE"),
        },
        pace: PULL_TIME,
    });
    for text in lines {
        let asked = Instant::now();
        stage.remote.speak(line(text));
        assert_eq!(stage.next().1, ReplyState::Loading);
        assert_eq!(stage.next().1, ReplyState::Speaking);
        let first_sound = asked.elapsed();
        assert_eq!(stage.next(), ("r1".to_string(), ReplyState::Finished, None));
        println!(
            "line: first sound after {:.2} s, finished after {:.2} s",
            first_sound.as_secs_f64(),
            asked.elapsed().as_secs_f64()
        );
    }
    let asked = Instant::now();
    stage.remote.speak(line(lines[1]));
    assert_eq!(stage.next().1, ReplyState::Loading);
    assert_eq!(stage.next().1, ReplyState::Speaking);
    std::thread::sleep(Duration::from_millis(600));
    let before = stage.tape.lock().expect("tape").len();
    let stopped = Instant::now();
    stage.remote.stop("main");
    assert_eq!(stage.next().1, ReplyState::Stopped);
    println!(
        "stop: state after {:.1} ms, asked {:.2} s into the line",
        stopped.elapsed().as_secs_f64() * 1_000.0,
        asked.elapsed().as_secs_f64()
    );
    std::thread::sleep(Duration::from_millis(200));
    let tape = stage.close();
    let after_stop = &tape[(before + PULL_FRAMES * 2).min(tape.len())..];
    assert!(after_stop.iter().all(|sample| *sample == 0.0));
    let first = tape
        .iter()
        .position(|sample| *sample != 0.0)
        .expect("sound");
    let last = tape
        .iter()
        .rposition(|sample| *sample != 0.0)
        .expect("sound");
    let voiced = &tape[first..=last];
    println!(
        "tape: {:.2} s from first to last sound, {} gaps of 5 ms or more inside",
        voiced.len() as f64 / f64::from(SAMPLE_RATE),
        gaps_in(voiced)
    );
    std::fs::write(&out, wav_of(voiced)).expect("the tape is written");
}
