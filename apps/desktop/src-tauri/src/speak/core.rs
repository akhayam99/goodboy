mod remote;

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use serde::Serialize;

use super::calls::{Calls, ReplyNote, Silenced};
use super::link::{Ears, Heard, Launcher, Line};
use super::output::{DeviceFault, Opened, Output};
use super::player::{Played, Player};
use super::silence::Silence;
use super::wire::{DoneReason, FailureReason, Frame, Request, Response};
pub(crate) use remote::Remote;

pub(crate) const IDLE_EXIT: Duration = Duration::from_secs(300);
pub(crate) const OUTPUT_IDLE: Duration = Duration::from_secs(10);
pub(crate) const ANSWER_TIMEOUT: Duration = Duration::from_secs(60);
pub(crate) const WATCH: Duration = Duration::from_millis(500);
const MAX_RESTARTS: u8 = 1;

pub(crate) const NO_HELPER: &str = "helper_missing";
pub(crate) const HELPER_STOPPED: &str = "helper_stopped";
pub(crate) const VOICE_DAMAGED: &str = "voice_damaged";
pub(crate) const MIC_TAKEN: &str = "mic_taken";
pub(crate) const SPEAK_FAILED: &str = "speak_failed";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum ReplyState {
    Loading,
    Speaking,
    Finished,
    Stopped,
    Failed,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Said {
    pub window_label: String,
    pub reply_id: String,
    pub language: String,
    pub text: String,
    pub is_ask: bool,
}

pub(crate) enum Msg {
    Speak(Said),
    Stop { window_label: String },
    Hush,
    Forget { language: String },
    Heard { generation: u64, heard: Heard },
    Played(Played),
    DeviceLost,
    Tick,
    Shutdown,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct VoicePaths {
    pub model: PathBuf,
    pub tokenizer: PathBuf,
    pub voice: PathBuf,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct VoiceFault {
    pub reason: &'static str,
    pub message: String,
}

pub(crate) trait Voices: Send {
    fn paths(&self, language: &str) -> Result<VoicePaths, VoiceFault>;

    fn report_damaged(&self, language: &str);
}

pub(crate) trait ReplyEvents: Send {
    fn state(&self, said: &Said, state: ReplyState, reason: Option<&str>, note: Option<&ReplyNote>);
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) enum Mic {
    Free,
    Held,
    Recording,
    Taken { app: Option<String> },
    Unclear,
}

pub(crate) trait MicWatch: Send {
    fn read(&self) -> Mic;

    fn is_allowed_in_calls(&self) -> bool;

    fn is_listening(&self) -> bool;
}

pub(crate) type Post = Arc<dyn Fn(Msg) -> bool + Send + Sync>;

pub(crate) struct Ports {
    pub voices: Box<dyn Voices>,
    pub events: Box<dyn ReplyEvents>,
    pub launcher: Arc<dyn Launcher>,
    pub output: Box<dyn Output>,
    pub player: Arc<Player>,
    pub mic: Box<dyn MicWatch>,
    pub silence: Arc<Silence>,
    pub post: Post,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Phase {
    Waiting,
    Making,
    Made,
    Draining { until: Duration },
}

struct Active {
    said: Said,
    paths: VoicePaths,
    line: u64,
    phase: Phase,
    has_spoken: bool,
    has_audio: bool,
    heard_at: Duration,
    mic_asked_at: Duration,
    restarts: u8,
}

struct Loading {
    id: u64,
    language: String,
}

struct Running {
    line: Box<dyn Line>,
    generation: u64,
    loaded: Option<String>,
    loading: Option<Loading>,
}

pub(crate) struct Core {
    ports: Ports,
    helper: Option<Running>,
    stream: Option<Box<dyn Opened>>,
    active: Option<Active>,
    calls: Calls,
    idle_since: Option<Duration>,
    next_id: u64,
    generation: u64,
}

impl Active {
    fn is_all_made(&self) -> bool {
        matches!(self.phase, Phase::Made | Phase::Draining { .. })
    }
}

impl Core {
    pub(crate) fn new(ports: Ports) -> Self {
        Core {
            ports,
            helper: None,
            stream: None,
            active: None,
            calls: Calls::default(),
            idle_since: None,
            next_id: 1,
            generation: 0,
        }
    }

    pub(crate) fn wait(&self, now: Duration) -> Option<Duration> {
        if let Some(active) = self.active.as_ref() {
            let left = match active.phase {
                Phase::Draining { until } => until.saturating_sub(now),
                _ => WATCH,
            };
            return Some(left.min(WATCH));
        }
        let stay = match (&self.stream, &self.helper) {
            (Some(_), _) => Some(OUTPUT_IDLE),
            (None, Some(_)) => Some(IDLE_EXIT),
            (None, None) => None,
        };
        let since = self.idle_since.unwrap_or(now);
        let idle = stay.map(|stay| (since + stay).saturating_sub(now));
        [idle, self.calls.wait(now)].into_iter().flatten().min()
    }

    fn is_open_question(&self, said: &Said) -> bool {
        said.is_ask && self.ports.mic.is_listening()
    }

    fn may_speak(&self, said: &Said, mic: &Mic) -> bool {
        match mic {
            Mic::Free => true,
            Mic::Held | Mic::Recording => false,
            Mic::Taken { .. } | Mic::Unclear => {
                !self.is_open_question(said) && self.ports.mic.is_allowed_in_calls()
            }
        }
    }

    fn read_mic(&mut self, now: Duration) -> Mic {
        let mic = self.ports.mic.read();
        self.calls.notice(mic, now)
    }

    fn silent_note(&mut self, said: &Said, mic: &Mic, was_heard: bool) -> Option<ReplyNote> {
        let silenced = Silenced {
            was_heard,
            is_question: self.is_open_question(said),
        };
        self.calls.silent_note(mic, silenced)
    }

    fn heard_note(&mut self) -> Option<ReplyNote> {
        let output = &self.ports.output;
        self.calls.heard_note(|| output.is_on_speakers())
    }

    fn silence_if_taken(&mut self, now: Duration) {
        let Some(active) = self.active.as_mut() else {
            return;
        };
        active.mic_asked_at = now;
        let has_spoken = active.has_spoken;
        let said = active.said.clone();
        let mic = self.read_mic(now);
        if self.may_speak(&said, &mic) {
            let note = has_spoken.then(|| self.heard_note()).flatten();
            if note.is_some() {
                self.tell(&said, ReplyState::Speaking, None, note.as_ref());
            }
            return;
        }
        log::info!("[speak] kept_silent mic={mic:?}");
        if !has_spoken {
            self.ports.silence.note(&mic);
        }
        let note = self.silent_note(&said, &mic, has_spoken);
        self.end_with(ReplyState::Stopped, Some(MIC_TAKEN), note.as_ref(), now);
    }

    fn watch_mic(&mut self, now: Duration) {
        let is_due = self
            .active
            .as_ref()
            .is_some_and(|active| now.saturating_sub(active.mic_asked_at) >= WATCH);
        if is_due {
            self.silence_if_taken(now);
        }
        if self.active.is_none() && self.calls.is_due(now) {
            self.read_mic(now);
        }
    }

    pub(crate) fn handle(&mut self, msg: Msg, now: Duration) {
        self.watch_mic(now);
        match msg {
            Msg::Speak(said) => self.speak(said, now),
            Msg::Stop { window_label } => self.stop(&window_label, now),
            Msg::Hush => self.end(ReplyState::Stopped, None, now),
            Msg::Forget { language } => self.forget(&language, now),
            Msg::Heard { generation, heard } => self.heard(generation, heard, now),
            Msg::Played(played) => self.played(played, now),
            Msg::DeviceLost => self.device_lost(now),
            Msg::Tick => self.tick(now),
            Msg::Shutdown => {}
        }
    }

    fn take_id(&mut self) -> u64 {
        let id = self.next_id;
        self.next_id += 1;
        id
    }

    fn emit(&self, said: &Said, state: ReplyState, reason: Option<&str>) {
        self.tell(said, state, reason, None);
    }

    fn tell(&self, said: &Said, state: ReplyState, reason: Option<&str>, note: Option<&ReplyNote>) {
        self.ports.events.state(said, state, reason, note);
    }

    fn hush(&mut self, active: &Active) {
        if active.phase != Phase::Making {
            return;
        }
        let Some(helper) = self.helper.as_mut() else {
            return;
        };
        if helper
            .line
            .send(&Request::Stop { id: active.line })
            .is_err()
        {
            self.helper = None;
        }
    }

    fn end(&mut self, state: ReplyState, reason: Option<&str>, now: Duration) {
        self.end_with(state, reason, None, now);
    }

    fn end_with(
        &mut self,
        state: ReplyState,
        reason: Option<&str>,
        note: Option<&ReplyNote>,
        now: Duration,
    ) {
        let Some(active) = self.active.take() else {
            return;
        };
        self.ports.player.silence();
        self.hush(&active);
        self.tell(&active.said, state, reason, note);
        self.idle_since = Some(now);
    }

    fn fail(&mut self, reason: &str, now: Duration) {
        self.end(ReplyState::Failed, Some(reason), now);
    }

    fn speak(&mut self, said: Said, now: Duration) {
        self.end(ReplyState::Stopped, None, now);
        self.ports.player.silence();
        self.emit(&said, ReplyState::Loading, None);
        let mic = self.read_mic(now);
        if !self.may_speak(&said, &mic) {
            log::info!("[speak] kept_silent mic={mic:?}");
            self.ports.silence.note(&mic);
            self.idle_since = Some(now);
            let note = self.silent_note(&said, &mic, false);
            return self.tell(&said, ReplyState::Stopped, Some(MIC_TAKEN), note.as_ref());
        }
        let paths = match self.ports.voices.paths(&said.language) {
            Ok(paths) => paths,
            Err(fault) => {
                log::warn!("[speak] voice_unusable reason={}", fault.message);
                self.idle_since = Some(now);
                return self.emit(&said, ReplyState::Failed, Some(fault.reason));
            }
        };
        if let Err(fault) = self.ready_output() {
            log::warn!("[speak] output_unusable reason={}", fault.message);
            self.idle_since = Some(now);
            return self.emit(&said, ReplyState::Failed, Some(fault.reason));
        }
        let line = self.take_id();
        self.ports.player.begin(line, &said.window_label);
        self.active = Some(Active {
            said,
            paths,
            line,
            phase: Phase::Waiting,
            has_spoken: false,
            has_audio: false,
            heard_at: now,
            mic_asked_at: now,
            restarts: 0,
        });
        self.drive(now);
    }

    fn ready_output(&mut self) -> Result<(), DeviceFault> {
        let default = self.ports.output.default_device();
        let is_current = self
            .stream
            .as_ref()
            .is_some_and(|open| default.as_deref() == Some(open.device()));
        if is_current {
            return Ok(());
        }
        self.stream = None;
        let post = Arc::clone(&self.ports.post);
        let opened = self.ports.output.open(
            Arc::clone(&self.ports.player),
            Box::new(move || {
                post(Msg::DeviceLost);
            }),
        )?;
        self.stream = Some(opened);
        Ok(())
    }

    fn launch(&mut self) -> Result<Running, String> {
        if !self.ports.launcher.is_present() {
            return Err("the reply voice is not part of this build".to_string());
        }
        self.generation += 1;
        let generation = self.generation;
        let post = Arc::clone(&self.ports.post);
        let player = Arc::clone(&self.ports.player);
        let line = self.ports.launcher.launch(Ears {
            deliver: Box::new(move |heard| post(Msg::Heard { generation, heard })),
            wait_for_room: Box::new(move || player.wait_for_room()),
        })?;
        Ok(Running {
            line,
            generation,
            loaded: None,
            loading: None,
        })
    }

    fn next_request(&mut self) -> Option<Request> {
        let active = self.active.as_ref()?;
        if active.phase != Phase::Waiting {
            return None;
        }
        let helper = self.helper.as_ref()?;
        if helper.loading.is_some() {
            return None;
        }
        if helper.loaded.as_deref() == Some(active.said.language.as_str()) {
            return Some(Request::Say {
                id: active.line,
                language: active.said.language.clone(),
                text: active.said.text.clone(),
            });
        }
        let paths = active.paths.clone();
        Some(Request::Load {
            id: self.take_id(),
            model_path: paths.model.to_string_lossy().into_owned(),
            tokenizer_path: paths.tokenizer.to_string_lossy().into_owned(),
            voice_path: paths.voice.to_string_lossy().into_owned(),
        })
    }

    fn sent(&mut self, request: Request) -> Result<(), String> {
        let language = self
            .active
            .as_ref()
            .map(|active| active.said.language.clone());
        let Some(helper) = self.helper.as_mut() else {
            return Err("the reply voice is not running".to_string());
        };
        helper.line.send(&request)?;
        match request {
            Request::Load { id, .. } => {
                helper.loaded = None;
                helper.loading = language.map(|language| Loading { id, language });
            }
            Request::Say { .. } => {
                if let Some(active) = self.active.as_mut() {
                    active.phase = Phase::Making;
                }
            }
            _ => {}
        }
        Ok(())
    }

    fn drive(&mut self, now: Duration) {
        if self.active.is_none() {
            return;
        }
        if self.helper.is_none() {
            match self.launch() {
                Ok(running) => self.helper = Some(running),
                Err(message) => {
                    log::warn!("[speak] helper_not_started reason={message}");
                    return self.fail(NO_HELPER, now);
                }
            }
        }
        let Some(request) = self.next_request() else {
            return;
        };
        if let Err(message) = self.sent(request) {
            log::warn!("[speak] helper_gone reason={message}");
            self.lost_helper(now);
        }
    }

    fn lost_helper(&mut self, now: Duration) {
        self.helper = None;
        let Some(active) = self.active.as_mut() else {
            self.idle_since = Some(now);
            return;
        };
        if active.is_all_made() {
            return;
        }
        if active.has_audio || active.restarts >= MAX_RESTARTS {
            return self.fail(HELPER_STOPPED, now);
        }
        active.restarts += 1;
        active.phase = Phase::Waiting;
        active.heard_at = now;
        self.drive(now);
    }

    fn heard(&mut self, generation: u64, heard: Heard, now: Duration) {
        let is_current = self
            .helper
            .as_ref()
            .is_some_and(|helper| helper.generation == generation);
        if !is_current {
            return;
        }
        match heard {
            Heard::Frame(frame) => self.frame(frame, now),
            Heard::Closed => {
                log::warn!("[speak] helper_closed");
                self.lost_helper(now);
            }
        }
    }

    fn loaded(&mut self, id: u64, now: Duration) {
        let Some(helper) = self.helper.as_mut() else {
            return;
        };
        let Some(loading) = helper.loading.take_if(|loading| loading.id == id) else {
            return;
        };
        helper.loaded = Some(loading.language);
        self.drive(now);
    }

    fn refused(&mut self, id: u64, reason: FailureReason, message: &str, now: Duration) {
        log::warn!("[speak] helper_refused reason={reason:?} message={message}");
        let refused_load = self
            .helper
            .as_mut()
            .and_then(|helper| helper.loading.take_if(|loading| loading.id == id));
        let is_ours = self.active.as_ref().is_some_and(|active| {
            let is_line = active.line == id;
            let is_load = refused_load
                .as_ref()
                .is_some_and(|loading| loading.language == active.said.language);
            is_line || is_load
        });
        if let (Some(loading), FailureReason::BadModel) = (&refused_load, reason) {
            self.ports.voices.report_damaged(&loading.language);
        }
        if !is_ours {
            return self.drive(now);
        }
        match reason {
            FailureReason::BadModel => self.fail(VOICE_DAMAGED, now),
            _ => self.fail(SPEAK_FAILED, now),
        }
    }

    fn frame(&mut self, frame: Frame, now: Duration) {
        match frame.response {
            Response::Loaded { id } => self.loaded(id, now),
            Response::Failed {
                id,
                reason,
                message,
            } => self.refused(id, reason, &message, now),
            Response::Audio { id, .. } => {
                let is_first_sound = self
                    .active
                    .as_ref()
                    .is_some_and(|active| active.line == id && !active.has_audio);
                if is_first_sound {
                    self.silence_if_taken(now);
                }
                let Some(active) = self.active.as_mut() else {
                    return;
                };
                if active.line != id || active.phase != Phase::Making {
                    return;
                }
                active.has_audio = true;
                active.heard_at = now;
                self.ports.player.push(id, &frame.samples);
            }
            Response::Done { id, reason, .. } => {
                let Some(active) = self.active.as_mut() else {
                    return;
                };
                let is_ours = active.line == id && active.phase == Phase::Making;
                if !is_ours || reason == DoneReason::Stopped {
                    return;
                }
                if reason == DoneReason::CutShort {
                    log::warn!("[speak] line_cut_short reply={}", active.said.reply_id);
                }
                active.phase = Phase::Made;
                active.heard_at = now;
                self.ports.player.end(id);
            }
            Response::Pong { .. } => {}
        }
    }

    fn played(&mut self, played: Played, now: Duration) {
        let Some(active) = self.active.as_mut() else {
            return;
        };
        match played {
            Played::Started { line } => {
                if line != active.line || active.has_spoken {
                    return;
                }
                active.has_spoken = true;
                self.ports.silence.clear();
                let said = active.said.clone();
                let note = self.heard_note();
                self.tell(&said, ReplyState::Speaking, None, note.as_ref());
            }
            Played::Drained { line, delay } => {
                if line != active.line || active.phase != Phase::Made {
                    return;
                }
                active.phase = Phase::Draining { until: now + delay };
                self.settle(now);
            }
        }
    }

    fn settle(&mut self, now: Duration) {
        let is_played = self.active.as_ref().is_some_and(
            |active| matches!(active.phase, Phase::Draining { until } if until <= now),
        );
        if !is_played {
            return;
        }
        let Some(active) = self.active.take() else {
            return;
        };
        self.ports.player.silence();
        self.emit(&active.said, ReplyState::Finished, None);
        self.idle_since = Some(now);
    }

    fn stop(&mut self, window_label: &str, now: Duration) {
        let is_owner = self
            .active
            .as_ref()
            .is_some_and(|active| active.said.window_label == window_label);
        if is_owner {
            self.end(ReplyState::Stopped, None, now);
        }
    }

    fn forget(&mut self, language: &str, now: Duration) {
        let is_speaking = self
            .active
            .as_ref()
            .is_some_and(|active| active.said.language == language);
        if is_speaking {
            self.end(ReplyState::Stopped, None, now);
        }
        let is_held = self.helper.as_ref().is_some_and(|helper| {
            let is_loading = helper
                .loading
                .as_ref()
                .is_some_and(|loading| loading.language == language);
            is_loading || helper.loaded.as_deref() == Some(language)
        });
        if is_held {
            self.helper = None;
            self.drive(now);
        }
    }

    fn device_lost(&mut self, now: Duration) {
        self.stream = None;
        if self.active.is_none() {
            return;
        }
        if let Err(fault) = self.ready_output() {
            log::warn!("[speak] output_lost reason={}", fault.message);
            self.fail(fault.reason, now);
        }
    }

    fn tick(&mut self, now: Duration) {
        self.settle(now);
        let Some(active) = self.active.as_ref() else {
            let idle = now.saturating_sub(self.idle_since.unwrap_or(now));
            if idle >= OUTPUT_IDLE {
                self.stream = None;
            }
            if idle >= IDLE_EXIT {
                self.helper = None;
            }
            return;
        };
        let is_stalled = now.saturating_sub(active.heard_at) >= ANSWER_TIMEOUT;
        if is_stalled && active.is_all_made() {
            log::warn!("[speak] output_stopped_playing");
            return self.fail(SPEAK_FAILED, now);
        }
        if is_stalled {
            log::warn!("[speak] helper_stopped_answering");
            return self.lost_helper(now);
        }
        if let Err(fault) = self.ready_output() {
            log::warn!("[speak] output_moved reason={}", fault.message);
            self.fail(fault.reason, now);
        }
    }
}

#[cfg(test)]
mod tests;
