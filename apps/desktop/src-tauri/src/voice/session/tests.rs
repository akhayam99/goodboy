use std::sync::atomic::{AtomicBool, AtomicI64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use super::{Captures, CapturesParams, StartParams};
use crate::meeting_recorder::capture::{
    Capture, CaptureBackend, CaptureEvent, CaptureFault, CaptureSink, Channel, SAMPLE_RATE,
};
use crate::transcribe::link::CommandRequest;
use crate::voice::error::VoiceError;
use crate::voice::ports::{VoiceEvents, VoiceSpeech};
use crate::voice::types::{
    level_of, MicState, Readiness, Spoken, TranscriptPayload, Unheard, MAX_CAPTURE_SAMPLES,
    MAX_MUTED_INTERVALS, MAX_VOCABULARY_WORDS,
};

static CLOCK: AtomicI64 = AtomicI64::new(1_000);

fn tick() -> i64 {
    CLOCK.fetch_add(10, Ordering::SeqCst)
}

type Hook = Box<dyn FnOnce() + Send>;

struct FakeCapture {
    is_stopped: Arc<AtomicBool>,
}

impl Capture for FakeCapture {
    fn stop(self: Box<Self>) {
        self.is_stopped.store(true, Ordering::SeqCst);
    }
}

#[derive(Default)]
struct FakeMic {
    fault: Mutex<Option<CaptureFault>>,
    sink: Mutex<Option<CaptureSink>>,
    is_stopped: Arc<AtomicBool>,
    opened: AtomicUsize,
    hook: Mutex<Option<Hook>>,
}

impl FakeMic {
    fn say(&self, seconds: f32) {
        let samples = vec![0.1; (seconds * SAMPLE_RATE as f32) as usize];
        let sink = self.sink.lock().unwrap().clone().unwrap();
        sink(CaptureEvent::Samples(Channel::Mic, samples));
    }

    fn say_at(&self, amplitude: f32) {
        let sink = self.sink.lock().unwrap().clone().unwrap();
        sink(CaptureEvent::Samples(Channel::Mic, vec![amplitude; 160]));
    }

    fn fail_with(&self, fault: CaptureFault) {
        *self.fault.lock().unwrap() = Some(fault);
    }

    fn is_stopped(&self) -> bool {
        self.is_stopped.load(Ordering::SeqCst)
    }
}

impl CaptureBackend for FakeMic {
    fn is_available(&self) -> bool {
        true
    }

    fn start(
        &self,
        _channel: Channel,
        sink: CaptureSink,
    ) -> Result<Box<dyn Capture>, CaptureFault> {
        self.opened.fetch_add(1, Ordering::SeqCst);
        if let Some(hook) = self.hook.lock().unwrap().take() {
            hook();
        }
        if let Some(fault) = self.fault.lock().unwrap().take() {
            return Err(fault);
        }
        self.is_stopped.store(false, Ordering::SeqCst);
        *self.sink.lock().unwrap() = Some(sink);
        Ok(Box::new(FakeCapture {
            is_stopped: Arc::clone(&self.is_stopped),
        }))
    }
}

struct FakeSpeech {
    readiness: Mutex<Readiness>,
    reply: Mutex<Result<Spoken, Unheard>>,
    heard: Mutex<Vec<(usize, String)>>,
    requests: Mutex<Vec<CommandRequest>>,
}

impl FakeSpeech {
    fn saying(text: &str) -> Self {
        FakeSpeech {
            readiness: Mutex::new(Readiness::Ready),
            reply: Mutex::new(Ok(Spoken {
                text: text.to_string(),
                language: Some("it".to_string()),
                settled: Some("it".to_string()),
            })),
            heard: Mutex::new(Vec::new()),
            requests: Mutex::new(Vec::new()),
        }
    }
}

impl VoiceSpeech for FakeSpeech {
    fn readiness(&self) -> Readiness {
        self.readiness.lock().unwrap().clone()
    }

    fn transcribe(&self, request: CommandRequest) -> Result<Spoken, Unheard> {
        self.heard
            .lock()
            .unwrap()
            .push((request.samples.len(), request.language.clone()));
        self.requests.lock().unwrap().push(request);
        self.reply.lock().unwrap().clone()
    }
}

#[derive(Default)]
struct Recorded {
    transcripts: Mutex<Vec<(String, TranscriptPayload)>>,
    states: Mutex<Vec<(String, MicState)>>,
    levels: Mutex<Vec<(String, f32)>>,
}

impl VoiceEvents for Recorded {
    fn transcript(&self, window_label: &str, payload: &TranscriptPayload) {
        self.transcripts
            .lock()
            .unwrap()
            .push((window_label.to_string(), payload.clone()));
    }

    fn mic_state(&self, window_label: &str, state: MicState) {
        self.states
            .lock()
            .unwrap()
            .push((window_label.to_string(), state));
    }

    fn level(&self, window_label: &str, level: f32) {
        self.levels
            .lock()
            .unwrap()
            .push((window_label.to_string(), level));
    }
}

struct Rig {
    captures: Arc<Captures>,
    mic: Arc<FakeMic>,
    speech: Arc<FakeSpeech>,
    events: Arc<Recorded>,
}

fn rig() -> Rig {
    let mic = Arc::new(FakeMic::default());
    let speech = Arc::new(FakeSpeech::saying("apri il calendario"));
    let events = Arc::new(Recorded::default());
    let captures = Captures::new(CapturesParams {
        backend: mic.clone(),
        speech: speech.clone(),
        events: events.clone(),
        now_ms: tick,
    });
    Rig {
        captures,
        mic,
        speech,
        events,
    }
}

fn begin(rig: &Rig, window_label: &str) -> Result<String, VoiceError> {
    rig.captures.start(StartParams {
        window_label,
        language: "it",
        vocabulary: vec!["ledger-core".to_string()],
        offered: vec!["it".to_string(), "xx".to_string(), "auto".to_string()],
        settled: Some("it".to_string()),
    })
}

fn states_of(rig: &Rig, window_label: &str) -> Vec<MicState> {
    rig.events
        .states
        .lock()
        .unwrap()
        .iter()
        .filter(|(label, _)| label == window_label)
        .map(|(_, state)| *state)
        .collect()
}

#[test]
fn a_held_key_listens_then_hands_the_words_to_its_own_window() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(2.0);
    rig.captures.stop(&id).unwrap().run();
    let transcripts = rig.events.transcripts.lock().unwrap();
    assert_eq!(transcripts.len(), 1);
    let (label, payload) = &transcripts[0];
    assert_eq!(label, "main");
    assert_eq!(payload.capture_id, id);
    assert_eq!(payload.committed, "apri il calendario");
    assert_eq!(payload.language, "it");
    assert!(payload.is_final);
    assert_eq!(payload.error, None);
    assert_eq!(
        states_of(&rig, "main"),
        vec![MicState::Listening, MicState::Working, MicState::Ready]
    );
    assert!(rig.mic.is_stopped());
    assert_eq!(
        rig.speech.heard.lock().unwrap().as_slice(),
        [(2 * SAMPLE_RATE as usize, "it".to_string())]
    );
}

#[test]
fn a_cancel_drops_the_audio_and_never_reaches_the_engine() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    rig.captures.cancel(&id);
    assert!(rig.mic.is_stopped());
    assert!(rig.speech.heard.lock().unwrap().is_empty());
    assert!(rig.events.transcripts.lock().unwrap().is_empty());
    assert_eq!(
        states_of(&rig, "main"),
        vec![MicState::Listening, MicState::Ready]
    );
    assert!(matches!(
        rig.captures.stop(&id),
        Err(VoiceError::UnknownCapture)
    ));
}

#[test]
fn a_start_from_another_window_is_busy_and_opens_no_second_stream() {
    let rig = rig();
    begin(&rig, "main").unwrap();
    let busy = begin(&rig, "win-2");
    assert_eq!(busy, Err(VoiceError::BusyInOtherWindow));
    assert_eq!(rig.mic.opened.load(Ordering::SeqCst), 1);
}

#[test]
fn a_second_start_from_the_same_window_returns_the_live_capture() {
    let rig = rig();
    let first = begin(&rig, "main").unwrap();
    let again = begin(&rig, "main").unwrap();
    assert_eq!(first, again);
    assert_eq!(rig.mic.opened.load(Ordering::SeqCst), 1);
}

#[test]
fn the_mic_is_free_for_another_window_after_a_stop() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.captures.stop(&id).unwrap();
    assert!(begin(&rig, "win-2").is_ok());
}

#[test]
fn a_capture_keeps_at_most_thirty_seconds() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(20.0);
    rig.mic.say(20.0);
    rig.captures.stop(&id).unwrap().run();
    let heard = rig.speech.heard.lock().unwrap();
    assert_eq!(heard[0].0, MAX_CAPTURE_SAMPLES);
}

#[test]
fn a_denied_mic_is_a_typed_fault_and_a_blocked_state() {
    let rig = rig();
    rig.mic.fail_with(CaptureFault::Denied);
    let result = begin(&rig, "main");
    assert_eq!(result, Err(VoiceError::Denied));
    assert_eq!(result.unwrap_err().kind(), "denied");
    assert_eq!(states_of(&rig, "main"), vec![MicState::Blocked]);
    rig.mic.fail_with(CaptureFault::NotAvailable);
    let again = begin(&rig, "main");
    assert!(matches!(again, Err(VoiceError::Unavailable(_))));
}

#[test]
fn a_denied_start_frees_the_mic_so_a_retry_can_open_it() {
    let rig = rig();
    rig.mic.fail_with(CaptureFault::Denied);
    assert_eq!(begin(&rig, "main"), Err(VoiceError::Denied));
    assert!(begin(&rig, "win-2").is_ok());
}

#[test]
fn a_missing_speech_model_says_downloading_and_never_opens_the_mic() {
    let rig = rig();
    *rig.speech.readiness.lock().unwrap() = Readiness::Downloading;
    assert_eq!(begin(&rig, "main"), Err(VoiceError::ModelDownloading));
    assert_eq!(states_of(&rig, "main"), vec![MicState::Downloading]);
    assert_eq!(rig.mic.opened.load(Ordering::SeqCst), 0);
    *rig.speech.readiness.lock().unwrap() = Readiness::Ready;
    assert!(begin(&rig, "main").is_ok());
}

#[test]
fn an_engine_that_cannot_run_here_is_unavailable() {
    let rig = rig();
    *rig.speech.readiness.lock().unwrap() = Readiness::Unavailable("not on this Mac".to_string());
    assert_eq!(
        begin(&rig, "main"),
        Err(VoiceError::Unavailable("not on this Mac".to_string()))
    );
}

#[test]
fn a_language_outside_the_offered_six_is_refused() {
    let rig = rig();
    let result = rig.captures.start(StartParams {
        window_label: "main",
        language: "xx",
        vocabulary: Vec::new(),
        offered: Vec::new(),
        settled: None,
    });
    assert_eq!(result, Err(VoiceError::InvalidLanguage));
    assert_eq!(rig.mic.opened.load(Ordering::SeqCst), 0);
}

#[test]
fn a_failed_decode_shows_the_error_and_leaves_the_text_empty() {
    let rig = rig();
    *rig.speech.reply.lock().unwrap() = Err(Unheard::Failed("Speech engine stopped".to_string()));
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    rig.captures.stop(&id).unwrap().run();
    let transcripts = rig.events.transcripts.lock().unwrap();
    assert_eq!(transcripts[0].1.committed, "");
    assert_eq!(
        transcripts[0].1.error.as_deref(),
        Some("Speech engine stopped")
    );
    assert_eq!(states_of(&rig, "main").last(), Some(&MicState::Ready));
}

#[test]
fn a_press_with_no_speech_says_nothing_and_skips_the_engine() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(0.1);
    rig.captures.stop(&id).unwrap().run();
    assert!(rig.speech.heard.lock().unwrap().is_empty());
    let transcripts = rig.events.transcripts.lock().unwrap();
    assert_eq!(transcripts[0].1.committed, "");
    assert_eq!(transcripts[0].1.error, None);
}

#[test]
fn a_late_answer_for_an_old_capture_is_dropped() {
    let rig = rig();
    let old = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    let pending = rig.captures.stop(&old).unwrap();
    let fresh = begin(&rig, "main").unwrap();
    pending.run();
    assert!(rig.events.transcripts.lock().unwrap().is_empty());
    assert_eq!(states_of(&rig, "main").last(), Some(&MicState::Listening));
    rig.mic.say(1.0);
    rig.captures.stop(&fresh).unwrap().run();
    let transcripts = rig.events.transcripts.lock().unwrap();
    assert_eq!(transcripts.len(), 1);
    assert_eq!(transcripts[0].1.capture_id, fresh);
}

#[test]
fn a_stop_names_its_capture_and_a_wrong_id_changes_nothing() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    assert!(matches!(
        rig.captures.stop("voice-capture-999"),
        Err(VoiceError::UnknownCapture)
    ));
    assert!(!rig.mic.is_stopped());
    assert!(rig.captures.stop(&id).is_ok());
}

#[test]
fn a_cancel_while_the_mic_is_still_opening_closes_it_when_it_opens() {
    let rig = rig();
    let captures = Arc::clone(&rig.captures);
    *rig.mic.hook.lock().unwrap() = Some(Box::new(move || {
        captures.cancel("voice-capture-1");
    }));
    assert_eq!(begin(&rig, "main"), Err(VoiceError::Cancelled));
    assert!(rig.mic.is_stopped());
    assert!(begin(&rig, "main").is_ok());
}

#[test]
fn closing_a_window_cancels_only_its_own_capture() {
    let rig = rig();
    let id = begin(&rig, "win-2").unwrap();
    rig.captures.cancel_window("main");
    assert!(!rig.mic.is_stopped());
    rig.captures.cancel_window("win-2");
    assert!(rig.mic.is_stopped());
    assert!(matches!(
        rig.captures.stop(&id),
        Err(VoiceError::UnknownCapture)
    ));
}

#[test]
fn each_capture_leaves_its_muted_interval_as_data() {
    let rig = rig();
    let first = begin(&rig, "main").unwrap();
    rig.captures.stop(&first).unwrap();
    let second = begin(&rig, "main").unwrap();
    rig.captures.cancel(&second);
    let muted = rig.captures.muted_intervals();
    assert_eq!(muted.len(), 2);
    assert!(muted
        .iter()
        .all(|span| span.ended_at_ms > span.started_at_ms));
    assert!(muted[0].ended_at_ms <= muted[1].started_at_ms);
}

#[test]
fn the_muted_list_stays_bounded() {
    let rig = rig();
    for _ in 0..(MAX_MUTED_INTERVALS + 5) {
        let id = begin(&rig, "main").unwrap();
        rig.captures.cancel(&id);
    }
    assert_eq!(rig.captures.muted_intervals().len(), MAX_MUTED_INTERVALS);
}

#[test]
fn a_lost_device_with_no_audio_reports_the_fault() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    let sink = rig.mic.sink.lock().unwrap().clone().unwrap();
    sink(CaptureEvent::Fault(
        Channel::Mic,
        CaptureFault::DeviceLost("the microphone was unplugged".to_string()),
    ));
    rig.captures.stop(&id).unwrap().run();
    let transcripts = rig.events.transcripts.lock().unwrap();
    assert_eq!(
        transcripts[0].1.error.as_deref(),
        Some("the microphone was unplugged")
    );
}

fn begin_auto(rig: &Rig, vocabulary: Vec<String>) -> String {
    rig.captures
        .start(StartParams {
            window_label: "main",
            language: "auto",
            vocabulary,
            offered: Vec::new(),
            settled: Some("auto".to_string()),
        })
        .unwrap()
}

fn partials_of(rig: &Rig) -> Vec<TranscriptPayload> {
    rig.events
        .transcripts
        .lock()
        .unwrap()
        .iter()
        .filter(|(_, payload)| !payload.is_final)
        .map(|(_, payload)| payload.clone())
        .collect()
}

#[test]
fn a_final_phrase_goes_out_as_a_command_with_its_vocabulary() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    rig.captures.stop(&id).unwrap().run();
    let requests = rig.speech.requests.lock().unwrap();
    assert_eq!(requests.len(), 1);
    assert!(!requests[0].is_partial);
    assert_eq!(requests[0].language, "it");
    assert_eq!(requests[0].vocabulary, vec!["ledger-core".to_string()]);
}

#[test]
fn a_phrase_carries_the_known_offered_languages_and_the_settled_one() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    rig.captures.partial(&id);
    rig.captures.stop(&id).unwrap().run();
    let requests = rig.speech.requests.lock().unwrap();
    assert_eq!(requests.len(), 2);
    for request in requests.iter() {
        assert_eq!(request.offered, vec!["it".to_string()]);
        assert_eq!(request.settled.as_deref(), Some("it"));
    }
}

#[test]
fn auto_is_never_a_settled_language() {
    let rig = rig();
    let id = begin_auto(&rig, Vec::new());
    rig.mic.say(1.0);
    rig.captures.stop(&id).unwrap().run();
    assert_eq!(rig.speech.requests.lock().unwrap()[0].settled, None);
}

#[test]
fn the_vocabulary_is_trimmed_and_bounded() {
    let rig = rig();
    let mut words = vec!["  ".to_string(), " payments-api ".to_string()];
    words.extend((0..200).map(|index| format!("word-{index}")));
    let id = begin_auto(&rig, words);
    rig.mic.say(1.0);
    rig.captures.stop(&id).unwrap().run();
    let requests = rig.speech.requests.lock().unwrap();
    assert_eq!(requests[0].vocabulary.len(), MAX_VOCABULARY_WORDS);
    assert_eq!(requests[0].vocabulary[0], "payments-api");
}

#[test]
fn a_partial_shows_the_words_so_far_without_ending_the_capture() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    assert!(rig.captures.partial(&id));
    let partials = partials_of(&rig);
    assert_eq!(partials.len(), 1);
    assert_eq!(partials[0].capture_id, id);
    assert_eq!(partials[0].committed, "");
    assert_eq!(partials[0].pending_words, 3);
    assert!(rig.speech.requests.lock().unwrap()[0].is_partial);
    assert!(!rig.mic.is_stopped());
}

#[test]
fn two_partials_that_agree_commit_their_words_and_the_final_resolves_the_rest() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    assert!(rig.captures.partial(&id));
    rig.mic.say(1.0);
    assert!(rig.captures.partial(&id));
    let partials = partials_of(&rig);
    assert_eq!(partials[1].committed, "apri il calendario");
    assert_eq!(partials[1].pending_words, 0);
    rig.captures.stop(&id).unwrap().run();
    let transcripts = rig.events.transcripts.lock().unwrap();
    let last = &transcripts.last().unwrap().1;
    assert!(last.is_final);
    assert_eq!(last.committed, "apri il calendario");
    assert_eq!(last.pending_words, 0);
}

#[test]
fn a_partial_skips_the_engine_until_new_audio_arrives() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(0.1);
    assert!(rig.captures.partial(&id));
    assert!(rig.speech.requests.lock().unwrap().is_empty());
    rig.mic.say(1.0);
    assert!(rig.captures.partial(&id));
    assert!(rig.captures.partial(&id));
    assert_eq!(rig.speech.requests.lock().unwrap().len(), 1);
}

#[test]
fn an_auto_partial_stays_auto_so_the_engine_prior_picks_the_language() {
    let rig = rig();
    let first = begin_auto(&rig, Vec::new());
    rig.mic.say(1.0);
    assert!(rig.captures.partial(&first));
    rig.captures.stop(&first).unwrap().run();
    let second = begin_auto(&rig, Vec::new());
    rig.mic.say(1.0);
    assert!(rig.captures.partial(&second));
    let requests = rig.speech.requests.lock().unwrap();
    assert!(requests.iter().all(|request| request.language == "auto"));
    assert_eq!(
        requests.iter().filter(|request| request.is_partial).count(),
        2
    );
}

#[test]
fn a_partial_for_a_stopped_capture_ends_its_ticker_and_shows_nothing() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    rig.captures.stop(&id).unwrap().run();
    assert!(!rig.captures.partial(&id));
    assert!(partials_of(&rig).is_empty());
}

#[test]
fn a_superseded_partial_shows_nothing_and_keeps_listening() {
    let rig = rig();
    *rig.speech.reply.lock().unwrap() = Err(Unheard::Superseded);
    let id = begin(&rig, "main").unwrap();
    rig.mic.say(1.0);
    assert!(rig.captures.partial(&id));
    assert!(partials_of(&rig).is_empty());
}

#[test]
fn only_one_ticker_runs_for_a_capture() {
    let rig = rig();
    let id = begin(&rig, "main").unwrap();
    assert!(rig.captures.claim_ticker(&id));
    assert!(!rig.captures.claim_ticker(&id));
    assert!(!rig.captures.claim_ticker("voice-capture-99"));
}

#[test]
fn the_level_is_zero_for_silence_and_capped_at_one() {
    assert_eq!(level_of(&[]), 0.0);
    assert_eq!(level_of(&[0.0; 160]), 0.0);
    assert_eq!(level_of(&[0.1; 160]), 0.63);
    assert_eq!(level_of(&[1.0; 160]), 1.0);
}

#[test]
fn speaking_sends_the_level_to_the_listening_window_only() {
    let rig = rig();
    let id = begin(&rig, "win-2").unwrap();
    rig.mic.say(0.1);
    let levels = rig.events.levels.lock().unwrap().clone();
    assert_eq!(levels, vec![("win-2".to_string(), 0.63)]);
    rig.captures.cancel(&id);
}

#[test]
fn the_level_sent_is_the_peak_since_the_last_one() {
    let rig = rig();
    let id = begin(&rig, "win-2").unwrap();
    rig.mic.say_at(0.1);
    rig.mic.say_at(1.0);
    for _ in 0..200 {
        if rig.events.levels.lock().unwrap().len() > 1 {
            break;
        }
        rig.mic.say_at(0.001);
    }
    let levels = rig.events.levels.lock().unwrap().clone();
    assert_eq!(levels.len(), 2);
    assert_eq!(levels[1].1, 1.0);
    rig.captures.cancel(&id);
}
