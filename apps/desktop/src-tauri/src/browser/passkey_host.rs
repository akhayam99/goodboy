use std::sync::Arc;
use std::time::Instant;

use serde::Deserialize;
use serde_json::Value;
use tauri::{AppHandle, Manager, Runtime};

use super::lifecycle;
use super::passkey::{Answer, PageAsk};
use super::passkey_ceremony::{AskHost, Notice, Outcome, PageError};
use super::passkey_desk::{Gate, PasskeyDesk, PasskeyRow};
use super::passkey_end::AskEnd;
use super::passkey_rp::PageFrame;
use super::reason::{self, PASSKEYS_UNAVAILABLE};
use super::registry::{PasskeyAccount, PasskeyAsk, TabState};
use super::BrowserRegistry;
use crate::util::MessageError;

const OFFERED: &str = "offered";
const CREATE: &str = "create";
const GET: &str = "get";
const ABORT: &str = "abort";
const NO_ANSWER: &str = "null";

#[derive(Deserialize)]
struct PageMessage {
    kind: String,
    #[serde(default)]
    ask: u64,
    #[serde(default)]
    options: Value,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Surface {
    pub(crate) is_on_screen: bool,
    pub(crate) is_window_front: bool,
    pub(crate) is_lend_awake: bool,
}

impl Surface {
    pub(crate) fn may_sign(self) -> bool {
        self.is_on_screen && self.is_window_front && !self.is_lend_awake
    }

    pub(crate) fn may_answer(self) -> bool {
        self.is_on_screen && !self.is_lend_awake
    }
}

fn surface_of<R: Runtime>(app: &AppHandle<R>, desk: &PasskeyDesk, tab_id: &str) -> Surface {
    let registry = app.state::<BrowserRegistry>();
    let is_on_screen = registry
        .facts(tab_id)
        .is_some_and(|facts| facts.is_shown && facts.state == TabState::Live);
    let is_window_front = registry
        .window_of(tab_id)
        .is_some_and(|label| desk.is_front(&label));
    Surface {
        is_on_screen,
        is_window_front,
        is_lend_awake: registry
            .lend_of(tab_id)
            .is_some_and(|lend| lend.act.is_awake()),
    }
}

struct TabHost<'a, R: Runtime> {
    app: &'a AppHandle<R>,
    desk: &'a PasskeyDesk,
    tab_id: &'a str,
    end: &'a AskEnd,
}

impl<R: Runtime> TabHost<'_, R> {
    fn surface(&self) -> Surface {
        surface_of(self.app, self.desk, self.tab_id)
    }

    fn show_ask(&self, ask: Option<PasskeyAsk>) {
        let shown = self
            .app
            .state::<BrowserRegistry>()
            .set_passkey_ask(self.tab_id, ask);
        if let Some(facts) = shown {
            lifecycle::announce(self.app, &facts);
        }
    }

    fn waits_for_the_person(&self) -> bool {
        self.show_ask(Some(PasskeyAsk::Repeated));
        let is_asked_again = self.end.wait_resume();
        self.show_ask(None);
        is_asked_again
    }
}

impl<R: Runtime> AskHost for TabHost<'_, R> {
    fn may_sign(&self) -> bool {
        !self.end.is_ended() && self.surface().may_sign()
    }

    fn may_answer(&self) -> bool {
        !self.end.is_ended() && self.surface().may_answer()
    }

    fn choose(&self, site: &str, accounts: &[PasskeyAccount]) -> Option<String> {
        self.show_ask(Some(PasskeyAsk::Choose {
            site: site.to_string(),
            accounts: accounts.to_vec(),
        }));
        let choice = self.end.wait_choice();
        self.show_ask(None);
        choice
    }

    fn missed(&self, notice: Notice) {
        self.desk.hold_miss(self.end);
        show_notice(self.app, self.tab_id, notice);
        self.end.wait_end(self.desk.miss_hold());
    }
}

fn off_the_main_thread(work: impl FnOnce() + Send + 'static) -> bool {
    let spawned = std::thread::Builder::new()
        .name("passkey".to_string())
        .spawn(work);
    if spawned.is_err() {
        log::warn!("[browser] passkey_refused reason=no-thread");
    }
    spawned.is_ok()
}

fn frame_refusal(desk: &PasskeyDesk, tab_id: &str) -> Outcome {
    let refusal = Outcome::refused(PageError::NotAllowed, "frame");
    if !desk.is_first_frame_ask(tab_id) {
        return refusal;
    }
    Outcome {
        notice: Some(Notice::Blocked),
        ..refusal
    }
}

fn show_notice<R: Runtime>(app: &AppHandle<R>, tab_id: &str, notice: Notice) {
    let registry = app.state::<BrowserRegistry>();
    let shown = match notice {
        Notice::Blocked => registry.mark_passkey_blocked(tab_id),
        Notice::Missing => registry.set_passkey_ask(tab_id, Some(PasskeyAsk::Missing)),
    };
    if let Some(facts) = shown {
        lifecycle::announce(app, &facts);
    }
}

fn asked<R: Runtime>(
    host: &TabHost<'_, R>,
    gate: Gate,
    message: &PageMessage,
    frame: &PageFrame,
) -> Outcome {
    if gate == Gate::Repeated && !host.waits_for_the_person() {
        return Outcome::refused(PageError::NotAllowed, "repeated").after_a_wait();
    }
    let ceremony = host.desk.ceremony(host.end, host);
    match message.kind.as_str() {
        CREATE => ceremony.create(frame, &message.options),
        _ => ceremony.get(frame, &message.options),
    }
}

fn run<R: Runtime>(
    app: &AppHandle<R>,
    desk: &PasskeyDesk,
    tab_id: &str,
    message: &PageMessage,
    frame: &PageFrame,
) -> Outcome {
    if !surface_of(app, desk, tab_id).may_sign() {
        return Outcome::refused(PageError::NotAllowed, "surface");
    }
    if !frame.is_main {
        return frame_refusal(desk, tab_id);
    }
    let entry = desk.enter(tab_id, frame, Instant::now());
    if entry.gate == Gate::TooSoon {
        return Outcome::refused(PageError::NotAllowed, "too-soon");
    }
    let Some(end) = desk.begin(tab_id, message.ask) else {
        return Outcome::refused(PageError::NotAllowed, "busy");
    };
    let limit = desk.limit_of(&message.options);
    let timed = Arc::clone(&end);
    let is_timed = off_the_main_thread(move || {
        if !timed.wait_end(limit) {
            timed.end();
        }
    });
    if !is_timed {
        desk.finish(&end);
        return Outcome::refused(PageError::NotAllowed, "no-thread");
    }
    let host = TabHost {
        app,
        desk,
        tab_id,
        end: &end,
    };
    let outcome = asked(&host, entry.gate, message, frame);
    if outcome.is_success() {
        desk.succeeded(tab_id, &entry);
    }
    if outcome.has_waited {
        desk.unanswered(tab_id, &entry, Instant::now());
    }
    let was_ended = end.is_ended();
    desk.finish(&end);
    if was_ended {
        return Outcome {
            notice: None,
            ..outcome
        };
    }
    outcome
}

fn answer<R: Runtime>(
    app: &AppHandle<R>,
    tab_id: &str,
    message: &PageMessage,
    frame: &PageFrame,
    answer: Answer,
) {
    let is_ceremony = message.kind == CREATE || message.kind == GET;
    let Some(desk) = app.try_state::<PasskeyDesk>() else {
        if is_ceremony {
            show_notice(app, tab_id, Notice::Blocked);
        }
        return;
    };
    if message.kind == OFFERED {
        answer(desk.is_offered(frame).to_string());
        return;
    }
    if !is_ceremony {
        return;
    }
    let outcome = run(app, &desk, tab_id, message, frame);
    if let Some(notice) = outcome.notice {
        show_notice(app, tab_id, notice);
    }
    answer(outcome.answer.json());
}

pub(crate) fn hear<R: Runtime>(app: &AppHandle<R>, tab_id: &str, ask: PageAsk) {
    let Ok(message) = serde_json::from_str::<PageMessage>(&ask.body) else {
        return;
    };
    if message.kind == ABORT {
        let desk = app.try_state::<PasskeyDesk>().filter(|_| ask.frame.is_main);
        if let Some(desk) = desk {
            desk.abort(tab_id, message.ask);
        }
        (ask.answer)(NO_ANSWER.to_string());
        return;
    }
    let app = app.clone();
    let tab_id = tab_id.to_string();
    off_the_main_thread(move || answer(&app, &tab_id, &message, &ask.frame, ask.answer));
}

pub(crate) fn new_document<R: Runtime>(app: &AppHandle<R>, tab_id: &str) {
    if let Some(desk) = app.try_state::<PasskeyDesk>() {
        desk.new_document(tab_id);
    }
}

pub(crate) fn closed_tab<R: Runtime>(app: &AppHandle<R>, tab_id: &str) {
    if let Some(desk) = app.try_state::<PasskeyDesk>() {
        desk.closed(tab_id);
    }
}

pub(crate) fn person_navigated<R: Runtime>(app: &AppHandle<R>, tab_id: &str) {
    if let Some(desk) = app.try_state::<PasskeyDesk>() {
        desk.person_navigated(tab_id);
    }
}

pub(crate) fn ask_again<R: Runtime>(app: &AppHandle<R>, tab_id: &str) {
    if let Some(desk) = app.try_state::<PasskeyDesk>() {
        desk.resume(tab_id);
    }
}

pub(crate) fn end_tab<R: Runtime>(app: &AppHandle<R>, tab_id: &str) {
    if let Some(desk) = app.try_state::<PasskeyDesk>() {
        desk.end_tab(tab_id);
    }
}

pub(crate) fn lend_woke<R: Runtime>(app: &AppHandle<R>, tab_id: &str) {
    let Some(desk) = app.try_state::<PasskeyDesk>() else {
        return;
    };
    desk.end_tab(tab_id);
    let registry = app.state::<BrowserRegistry>();
    let is_asking = registry
        .facts(tab_id)
        .is_some_and(|facts| facts.is_passkey_blocked || facts.passkey_ask.is_some());
    if !is_asking {
        return;
    }
    if let Some(facts) = registry.clear_passkey(tab_id) {
        lifecycle::announce(app, &facts);
    }
}

pub(crate) fn choose<R: Runtime>(app: &AppHandle<R>, tab_id: &str, credential_id: &str) {
    if let Some(desk) = app.try_state::<PasskeyDesk>() {
        desk.choose(tab_id, credential_id);
    }
}

pub(crate) fn rows<R: Runtime>(app: &AppHandle<R>) -> Result<Vec<PasskeyRow>, MessageError> {
    let Some(desk) = app.try_state::<PasskeyDesk>() else {
        return Ok(Vec::new());
    };
    desk.rows()
        .map_err(|_| reason::failed(PASSKEYS_UNAVAILABLE))
}

pub(crate) fn remove<R: Runtime>(
    app: &AppHandle<R>,
    credential_id: &str,
) -> Result<Vec<PasskeyRow>, MessageError> {
    let Some(desk) = app.try_state::<PasskeyDesk>() else {
        return Err(reason::refused(reason::UNSUPPORTED_PLATFORM));
    };
    desk.remove(credential_id)
        .map_err(|_| reason::failed(PASSKEYS_UNAVAILABLE))
}
