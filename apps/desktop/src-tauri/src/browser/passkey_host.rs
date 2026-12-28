use std::sync::Arc;
use std::time::Instant;

use serde::Deserialize;
use serde_json::Value;
use tauri::{AppHandle, Manager, Runtime};

use super::lifecycle;
use super::passkey::{Answer, PageAsk};
use super::passkey_ceremony::{AskHost, Notice, Outcome, PageError};
use super::passkey_desk::{Entry, Gate, PasskeyDesk, PasskeyRow};
use super::passkey_end::AskEnd;
use super::passkey_offer::{is_offer_sign_in, is_offer_site, landing_of, Landing, OFFER};
use super::passkey_rp::PageFrame;
use super::reason::{self, PASSKEYS_UNAVAILABLE};
use super::registry::{AskChange, PasskeyAccount, PasskeyAsk, TabState};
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
    frame: &'a PageFrame,
    navigation: Option<u64>,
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

    fn show_miss(&self, notice: Notice) {
        if notice == Notice::Blocked {
            show_notice(self.app, self.tab_id, notice);
            return;
        }
        change_ask(
            self.app,
            self.tab_id,
            AskChange {
                navigation: self.navigation,
                is_from: |_| true,
                to: Some(PasskeyAsk::Missing { is_waiting: true }),
            },
        );
        if !is_offer_sign_in(self.frame) {
            return;
        }
        let profile = self.app.state::<BrowserRegistry>().profile_of(self.tab_id);
        if let Some(profile) = profile {
            self.desk.owe_offer(profile);
        }
    }

    fn settle_miss(&self) {
        change_ask(
            self.app,
            self.tab_id,
            AskChange {
                navigation: self.navigation,
                is_from: |ask| ask == Some(&PasskeyAsk::Missing { is_waiting: true }),
                to: Some(PasskeyAsk::Missing { is_waiting: false }),
            },
        );
    }

    fn waits_after_a_miss(&self, notice: Notice) -> bool {
        self.show_miss(notice);
        let is_asked_again = self.end.wait_resume();
        self.settle_miss();
        is_asked_again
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
        self.show_miss(notice);
        self.end.wait_end(self.desk.miss_hold());
        self.settle_miss();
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

fn change_ask<R: Runtime>(app: &AppHandle<R>, tab_id: &str, change: AskChange) {
    let registry = app.state::<BrowserRegistry>();
    if !registry.change_passkey_ask(tab_id, change) {
        return;
    }
    if let Some(facts) = registry.facts(tab_id) {
        lifecycle::announce(app, &facts);
    }
}

fn show_notice<R: Runtime>(app: &AppHandle<R>, tab_id: &str, notice: Notice) {
    let registry = app.state::<BrowserRegistry>();
    let shown = match notice {
        Notice::Blocked => registry.mark_passkey_blocked(tab_id),
        Notice::Missing => {
            registry.set_passkey_ask(tab_id, Some(PasskeyAsk::Missing { is_waiting: false }))
        }
    };
    if let Some(facts) = shown {
        lifecycle::announce(app, &facts);
    }
}

enum After {
    Nothing,
    SayMissing(Notice),
    SayElsewhere,
    Fade(Entry),
}

struct Ran {
    outcome: Outcome,
    after: After,
}

impl Ran {
    fn of(outcome: Outcome) -> Self {
        Self {
            outcome,
            after: After::Nothing,
        }
    }
}

struct Answered<'a> {
    desk: &'a PasskeyDesk,
    tab_id: &'a str,
    navigation: Option<u64>,
}

fn say_after<R: Runtime>(app: &AppHandle<R>, answered: Answered<'_>, after: After) {
    let Answered {
        desk,
        tab_id,
        navigation,
    } = answered;
    let say = |ask: PasskeyAsk| {
        change_ask(
            app,
            tab_id,
            AskChange {
                navigation,
                is_from: |shown| shown.is_none(),
                to: Some(ask),
            },
        );
    };
    match after {
        After::Nothing => {}
        After::SayMissing(Notice::Blocked) => show_notice(app, tab_id, Notice::Blocked),
        After::SayMissing(Notice::Missing) => say(PasskeyAsk::Missing { is_waiting: false }),
        After::SayElsewhere => say(PasskeyAsk::Elsewhere),
        After::Fade(entry) => {
            std::thread::sleep(desk.quiet());
            if !desk.is_last_ask(tab_id, &entry) {
                return;
            }
            change_ask(
                app,
                tab_id,
                AskChange {
                    navigation,
                    is_from: |shown| shown == Some(&PasskeyAsk::Missing { is_waiting: false }),
                    to: None,
                },
            );
        }
    }
}

fn refused_repeat<R: Runtime>(
    host: &TabHost<'_, R>,
    entry: &Entry,
    message: &PageMessage,
) -> Option<Outcome> {
    if entry.gate != Gate::Repeated {
        return None;
    }
    if message.kind != GET || host.desk.holds_one_for(entry) {
        return (!host.waits_for_the_person())
            .then(|| Outcome::refused(PageError::NotAllowed, "repeated").after_a_wait());
    }
    let notice = entry.missed.unwrap_or(Notice::Missing);
    (!host.waits_after_a_miss(notice)).then(|| {
        Outcome::refused(PageError::NotAllowed, "repeated-no-passkey").after_a_miss(notice)
    })
}

fn asked<R: Runtime>(
    host: &TabHost<'_, R>,
    entry: &Entry,
    message: &PageMessage,
    frame: &PageFrame,
) -> Outcome {
    if let Some(refusal) = refused_repeat(host, entry, message) {
        return refusal;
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
    navigation: Option<u64>,
) -> Ran {
    if !surface_of(app, desk, tab_id).may_sign() {
        return Ran::of(Outcome::refused(PageError::NotAllowed, "surface"));
    }
    if !frame.is_main {
        return Ran::of(frame_refusal(desk, tab_id));
    }
    let entry = desk.enter(tab_id, frame, Instant::now());
    if entry.gate == Gate::TooSoon {
        let missed = entry.missed.filter(|_| message.kind == GET);
        return Ran {
            outcome: Outcome::refused(PageError::NotAllowed, "too-soon"),
            after: missed.map_or(After::Nothing, After::SayMissing),
        };
    }
    let Some(end) = desk.begin(tab_id, message.ask) else {
        return Ran {
            outcome: Outcome::refused(PageError::NotAllowed, "busy"),
            after: match desk.is_busy_elsewhere(tab_id) {
                true => After::SayElsewhere,
                false => After::Nothing,
            },
        };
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
        return Ran::of(Outcome::refused(PageError::NotAllowed, "no-thread"));
    }
    let host = TabHost {
        app,
        desk,
        tab_id,
        end: &end,
        frame,
        navigation,
    };
    let outcome = asked(&host, &entry, message, frame);
    if outcome.is_success() {
        desk.succeeded(tab_id, &entry);
    }
    if outcome.is_success() && is_offer_site(frame) {
        forget_offers(app, desk);
    }
    if outcome.has_waited {
        desk.unanswered(tab_id, &entry, Instant::now());
    }
    if let Some(notice) = outcome.missed {
        desk.remember_miss(tab_id, &entry, notice);
    }
    let was_ended = end.is_ended();
    let is_left_miss = end.is_left() && outcome.missed == Some(Notice::Missing);
    desk.finish(&end);
    let after = match is_left_miss {
        true => After::Fade(entry),
        false => After::Nothing,
    };
    let notice = outcome.notice.filter(|_| !was_ended);
    Ran {
        outcome: Outcome { notice, ..outcome },
        after,
    }
}

fn forget_offers<R: Runtime>(app: &AppHandle<R>, desk: &PasskeyDesk) {
    desk.forget_offers();
    for facts in app.state::<BrowserRegistry>().drop_passkey_offers() {
        lifecycle::announce(app, &facts);
    }
}

pub(crate) fn landed<R: Runtime>(app: &AppHandle<R>, tab_id: &str, url: &str) {
    let Some(desk) = app.try_state::<PasskeyDesk>() else {
        return;
    };
    let landing = landing_of(url);
    if landing == Landing::AddPage {
        forget_offers(app, &desk);
        return;
    }
    let registry = app.state::<BrowserRegistry>();
    let is_own_tab = registry
        .facts(tab_id)
        .is_some_and(|facts| facts.opener_id.is_none());
    let is_owed = registry
        .profile_of(tab_id)
        .is_some_and(|profile| desk.owes_offer(&profile));
    if landing != Landing::SignedIn || !is_own_tab || !is_owed {
        return;
    }
    if let Some(facts) = registry.offer_passkey(tab_id, OFFER) {
        lifecycle::announce(app, &facts);
    }
}

fn answer<R: Runtime>(
    app: &AppHandle<R>,
    tab_id: &str,
    message: &PageMessage,
    frame: &PageFrame,
    navigation: Option<u64>,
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
    let Ran { outcome, after } = run(app, &desk, tab_id, message, frame, navigation);
    if let Some(notice) = outcome.notice {
        show_notice(app, tab_id, notice);
    }
    answer(outcome.answer.json());
    let answered = Answered {
        desk: &desk,
        tab_id,
        navigation,
    };
    say_after(app, answered, after);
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
    let navigation = app.state::<BrowserRegistry>().navigation_of(&tab_id);
    off_the_main_thread(move || {
        answer(&app, &tab_id, &message, &ask.frame, navigation, ask.answer)
    });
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
