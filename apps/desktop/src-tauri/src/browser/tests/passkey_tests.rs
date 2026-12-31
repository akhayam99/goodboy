use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::sync::Arc;
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tauri::test::MockRuntime;
use tauri::{App, Manager};

use super::BrowserRegistry;
use super::{app_with_windows, northwind, open, url, webview, window, PANE};
use crate::browser::act::note_sign_in;
use crate::browser::commands::{
    ask_passkey_again, choose_passkey, dismiss_passkey, list_passkeys, remove_passkey, steered_tab,
};
use crate::browser::guard::label_of;
use crate::browser::host::{close_tab, open_tab, OpenTab};
use crate::browser::lend::{lend_tab, LendParams};
use crate::browser::lifecycle::hide_tab;
use crate::browser::load::{report_load, LoadPhase};
use crate::browser::passkey::test_support::page_ask;
use crate::browser::passkey_ceremony::test_support::{
    create_options, get_options, listed, page, SoftAuthenticator, Touch,
};
use crate::browser::passkey_ceremony::timeout_of;
use crate::browser::passkey_desk::{DeskParts, Pace, PasskeyDesk};
use crate::browser::passkey_host::hear;
use crate::browser::passkey_offer::OFFER;
use crate::browser::passkey_rp::PageFrame;
use crate::browser::passkey_store::test_support::scratch_store;
use crate::browser::reason::{BROWSER_CALLER, TAB_GONE};
use crate::browser::registry::{PasskeyAsk, TabFacts};
use crate::util::source_scan::production_hits;
use crate::util::test_time::at_most;
use crate::util::{lock_or_recover, MessageError};

const SESSION: &str = "harborline";
const NOT_ALLOWED: &str = "NotAllowedError";
const WAITING: Option<PasskeyAsk> = Some(PasskeyAsk::Missing { is_waiting: true });
const ANSWERED: Option<PasskeyAsk> = Some(PasskeyAsk::Missing { is_waiting: false });
const PATIENCE: Duration = Duration::from_secs(10);

struct Bench {
    app: App<MockRuntime>,
    chip: Arc<SoftAuthenticator>,
    is_front: Arc<AtomicBool>,
}

fn is_waiting_bar(ask: &Option<PasskeyAsk>) -> bool {
    matches!(
        ask,
        Some(
            PasskeyAsk::Missing { is_waiting: true }
                | PasskeyAsk::Unsupported { is_waiting: true }
                | PasskeyAsk::Touch { .. }
                | PasskeyAsk::Choose { .. }
                | PasskeyAsk::Repeated
        )
    )
}

fn long_hold() -> Duration {
    Duration::from_secs(120)
}

fn short_hold() -> Duration {
    Duration::from_millis(60)
}

fn short_limit(_options: &Value) -> Duration {
    at_most(Duration::from_millis(300))
}

const UNPACED: Pace = Pace {
    quiet: Duration::ZERO,
    refusal_shown: Duration::from_secs(120),
    miss_hold: long_hold,
    limit: timeout_of,
};

const QUIET: Pace = Pace {
    quiet: Duration::from_secs(120),
    ..UNPACED
};

fn bench() -> Bench {
    bench_paced(UNPACED)
}

fn bench_paced(pace: Pace) -> Bench {
    let app = app_with_windows(&["main", "win-2"]);
    let chip = Arc::new(SoftAuthenticator::with(Touch::Given));
    let is_front = Arc::new(AtomicBool::new(true));
    let front = Arc::clone(&is_front);
    app.manage(PasskeyDesk::of(DeskParts {
        store: scratch_store(),
        authenticator: Arc::clone(&chip) as _,
        is_public_suffix: listed,
        is_front: Box::new(move |label| label == "main" && front.load(Ordering::SeqCst)),
        pace,
    }));
    Bench {
        app,
        chip,
        is_front,
    }
}

impl Bench {
    fn send(&self, tab_id: &str, kind: &str, ask: u64, options: Value) -> Receiver<String> {
        self.send_from(tab_id, kind, ask, options, true)
    }

    fn send_from(
        &self,
        tab_id: &str,
        kind: &str,
        ask: u64,
        options: Value,
        is_main: bool,
    ) -> Receiver<String> {
        let mut frame = page("login.harborline.test");
        frame.is_main = is_main;
        self.send_in(
            tab_id,
            frame,
            json!({ "kind": kind, "ask": ask, "options": options }),
        )
    }

    fn send_in(&self, tab_id: &str, frame: PageFrame, message: Value) -> Receiver<String> {
        let (ask, answers) = page_ask(&message.to_string(), frame);
        hear(self.app.handle(), tab_id, ask);
        answers
    }

    fn create_at(&self, tab_id: &str, host: &str) -> Value {
        let mut options = create_options("dana");
        options["rpId"] = Value::Null;
        let message = json!({ "kind": "create", "ask": 1, "options": options });
        answer(&self.send_in(tab_id, page(host), message))
    }

    fn steer(&self, tab_id: &str) {
        steered_tab(&webview(&self.app, "main"), tab_id).expect("the window owns the tab");
    }

    fn reload_by_the_page(&self, tab_id: &str) {
        report_load(
            self.app.handle(),
            tab_id,
            LoadPhase::Started,
            "https://login.harborline.test/",
        );
    }

    fn told(&self, tab_id: &str, ask: u64, leave: Leave) -> Told {
        self.app.state::<BrowserRegistry>().clear_passkey(tab_id);
        let answers = self.send(tab_id, "get", ask, get_options());
        let started = Instant::now();
        let waiting = loop {
            if let Ok(text) = answers.try_recv() {
                break Err(text);
            }
            if is_waiting_bar(&self.facts(tab_id).passkey_ask) {
                break Ok(self.ask_kind(tab_id));
            }
            assert!(started.elapsed() < at_most(PATIENCE), "the wait ran out");
            std::thread::sleep(Duration::from_millis(2));
        };
        let line = match waiting {
            Ok(line) => line,
            Err(text) => {
                return Told {
                    answer: serde_json::from_str(&text).expect("the answer is json"),
                    timing: Timing::AtOnce,
                    line: Value::Null,
                    has_bar_after: self.has_bar_after(tab_id),
                }
            }
        };
        match leave {
            Leave::AbortAtOnce => {
                answer(&self.send(tab_id, "abort", ask, Value::Null));
            }
            Leave::Dismiss | Leave::ChooserLeft => {
                dismiss_passkey(&webview(&self.app, "main"), tab_id).expect("dismisses");
            }
            Leave::Timeout => {}
        }
        Told {
            answer: answer(&answers),
            timing: Timing::AfterAWait,
            line,
            has_bar_after: self.has_bar_after(tab_id),
        }
    }

    fn has_bar_after(&self, tab_id: &str) -> bool {
        std::thread::sleep(Duration::from_millis(40));
        self.facts(tab_id).passkey_ask.is_some()
    }

    fn create(&self, tab_id: &str, user: &str) -> Value {
        answer(&self.send(tab_id, "create", 1, create_options(user)))
    }

    fn cancel_get(&self, tab_id: &str, ask: u64) {
        self.set_touch(Touch::Cancelled);
        assert_eq!(
            answer(&self.send(tab_id, "get", ask, get_options()))["error"],
            NOT_ALLOWED
        );
    }

    fn ask_kind(&self, tab_id: &str) -> Value {
        serde_json::to_value(self.facts(tab_id)).expect("facts are json")["passkeyAsk"]["kind"]
            .clone()
    }

    fn set_touch(&self, touch: Touch) {
        *lock_or_recover(&self.chip.touch) = touch;
    }

    fn touches(&self) -> usize {
        self.chip.reasons().len()
    }

    fn held_get(&self, tab_id: &str) -> Receiver<String> {
        let before = self.touches();
        self.set_touch(Touch::HeldUntilTheEnd);
        let answers = self.send(tab_id, "get", 2, get_options());
        wait_until(|| self.touches() > before);
        answers
    }

    fn facts(&self, tab_id: &str) -> TabFacts {
        self.app
            .state::<BrowserRegistry>()
            .facts(tab_id)
            .expect("tab exists")
    }

    fn rows(&self) -> usize {
        list_passkeys(&webview(&self.app, "main"))
            .expect("lists")
            .len()
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Leave {
    AbortAtOnce,
    Dismiss,
    Timeout,
    ChooserLeft,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Timing {
    AtOnce,
    AfterAWait,
}

#[derive(Clone, Debug, PartialEq)]
struct Told {
    answer: Value,
    timing: Timing,
    line: Value,
    has_bar_after: bool,
}

fn page_sees(told: &[Told]) -> Vec<(Value, Timing, bool)> {
    told.iter()
        .map(|told| (told.answer.clone(), told.timing, told.has_bar_after))
        .collect()
}

fn person_sees(told: &[Told]) -> Vec<Value> {
    told.iter().map(|told| told.line.clone()).collect()
}

fn four_asks(pace: Pace, leave: Leave, accounts: usize) -> Vec<Told> {
    let bench = bench_paced(pace);
    let id = open(&bench.app, "main", SESSION);
    for user in ["dana", "mara"].iter().take(accounts) {
        assert!(bench.create(&id, user)["created"].is_object());
    }
    bench.set_touch(Touch::HeldUntilTheEnd);
    (1..=4)
        .map(|turn| bench.told(&id, 10 + turn, leave))
        .collect()
}

fn wait_until(is_done: impl Fn() -> bool) {
    let started = Instant::now();
    while !is_done() {
        assert!(started.elapsed() < at_most(PATIENCE), "the wait ran out");
        std::thread::sleep(Duration::from_millis(5));
    }
}

fn answer(answers: &Receiver<String>) -> Value {
    let text = answers
        .recv_timeout(at_most(PATIENCE))
        .expect("the page is answered");
    serde_json::from_str(&text).expect("the answer is json")
}

fn is_left_unanswered(answers: &Receiver<String>) -> bool {
    answers.recv_timeout(at_most(PATIENCE)) == Err(RecvTimeoutError::Disconnected)
}

fn refusal(result: Result<impl std::fmt::Debug, MessageError>) -> String {
    match result {
        Err(MessageError::Refused(code) | MessageError::Failed(code)) => code,
        Ok(value) => panic!("not refused: {value:?}"),
    }
}

#[test]
fn a_tab_creates_a_passkey_and_signs_in_with_it() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let created = bench.create(&id, "dana");
    assert!(created["created"]["attestationObject"].is_string());
    let asserted = answer(&bench.send(&id, "get", 2, get_options()));
    assert_eq!(
        asserted["asserted"]["credentialId"],
        created["created"]["credentialId"]
    );
    assert_eq!(bench.touches(), 2);
    assert_eq!(bench.facts(&id).passkey_ask, None);
    assert!(!bench.facts(&id).is_passkey_blocked);
}

#[test]
fn says_the_mac_can_verify_only_to_the_page_itself() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    assert_eq!(answer(&bench.send(&id, "offered", 0, Value::Null)), true);
    let body = json!({ "kind": "offered" }).to_string();
    let mut frame = page("login.harborline.test");
    frame.is_main = false;
    let (ask, answers) = page_ask(&body, frame);
    hear(bench.app.handle(), &id, ask);
    assert_eq!(answer(&answers), false);
    assert_eq!(bench.touches(), 0);
}

#[test]
fn a_message_that_is_not_ours_is_left_unanswered() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    for body in [
        "",
        "get",
        "{}",
        r#"{"kind":"list"}"#,
        r#"{"kind":7}"#,
        "[1,2]",
    ] {
        let (ask, answers) = page_ask(body, page("login.harborline.test"));
        hear(bench.app.handle(), &id, ask);
        assert!(is_left_unanswered(&answers), "{body}");
    }
    assert_eq!(bench.touches(), 0);
    assert_eq!(bench.rows(), 0);
}

#[test]
fn a_second_ask_is_refused_while_one_waits_for_a_touch() {
    let bench = bench();
    let first = open(&bench.app, "main", SESSION);
    let second = open(&bench.app, "main", SESSION);
    bench.create(&first, "dana");
    let waiting = bench.held_get(&first);
    let touches = bench.touches();
    let refused = answer(&bench.send(&first, "get", 3, get_options()));
    assert_eq!(refused["error"], NOT_ALLOWED);
    let other = answer(&bench.send(&second, "create", 1, create_options("mara")));
    assert_eq!(other["error"], NOT_ALLOWED);
    assert_eq!(bench.touches(), touches);
    assert_eq!(bench.rows(), 1);
    assert_eq!(
        answer(&bench.send(&first, "abort", 2, Value::Null)),
        Value::Null
    );
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    bench.set_touch(Touch::Given);
    assert!(answer(&bench.send(&first, "get", 4, get_options()))["asserted"].is_object());
}

#[test]
fn an_abort_for_another_ask_ends_nothing() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    let waiting = bench.held_get(&id);
    answer(&bench.send(&id, "abort", 9, Value::Null));
    assert_eq!(
        waiting.recv_timeout(Duration::from_millis(100)),
        Err(RecvTimeoutError::Timeout)
    );
    answer(&bench.send(&id, "abort", 2, Value::Null));
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
}

#[test]
fn closing_the_tab_ends_the_touch_it_waits_for() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    let waiting = bench.held_get(&id);
    close_tab(bench.app.handle(), &id).expect("closes");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.rows(), 1);
    let next = open(&bench.app, "main", SESSION);
    bench.set_touch(Touch::Given);
    assert!(answer(&bench.send(&next, "get", 1, get_options()))["asserted"].is_object());
}

#[test]
fn a_new_page_load_ends_the_touch_and_leaves_no_notice() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    let waiting = bench.held_get(&id);
    report_load(
        bench.app.handle(),
        &id,
        LoadPhase::Started,
        "https://northwind.test/",
    );
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&id).passkey_ask, None);
}

#[test]
fn hiding_the_tab_ends_the_touch_and_a_hidden_tab_asks_for_none() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    let waiting = bench.held_get(&id);
    hide_tab(bench.app.handle(), &id, 100).expect("hides");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    bench.set_touch(Touch::Given);
    let touches = bench.touches();
    let hidden = answer(&bench.send(&id, "get", 3, get_options()));
    assert_eq!(hidden["error"], NOT_ALLOWED);
    assert_eq!(bench.touches(), touches);
    assert_eq!(bench.facts(&id).passkey_ask, None);
}

#[test]
fn lending_the_tab_ends_the_touch_and_a_lent_tab_asks_for_none() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    let waiting = bench.held_get(&id);
    lend_tab(
        &webview(&bench.app, "main"),
        LendParams {
            tab_id: &id,
            session_id: SESSION,
            site: None,
            start: None,
            is_covered: false,
            is_serving: true,
        },
    )
    .expect("lends");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    bench.set_touch(Touch::Given);
    let touches = bench.touches();
    assert_eq!(
        answer(&bench.send(&id, "get", 3, get_options()))["error"],
        NOT_ALLOWED
    );
    assert_eq!(
        answer(&bench.send(&id, "create", 4, create_options("mara")))["error"],
        NOT_ALLOWED
    );
    assert_eq!(bench.touches(), touches);
    assert_eq!(bench.rows(), 1);
}

const LENT_SITE: &str = "https://acme.test";
const SIGN_IN_PAGE: &str = "https://login.harborline.test/";

fn lend_for_the_site(bench: &Bench, tab_id: &str) {
    lend_tab(
        &webview(&bench.app, "main"),
        LendParams {
            tab_id,
            session_id: SESSION,
            site: Some(LENT_SITE),
            start: None,
            is_covered: false,
            is_serving: true,
        },
    )
    .expect("lends");
}

fn land_in(app: &App<MockRuntime>, tab_id: &str, url: &str) {
    report_load(app.handle(), tab_id, LoadPhase::Started, url);
    report_load(app.handle(), tab_id, LoadPhase::Finished, url);
}

fn land(bench: &Bench, tab_id: &str, url: &str) {
    land_in(&bench.app, tab_id, url);
}

#[test]
fn a_lent_tab_takes_a_passkey_while_it_is_away_and_none_once_it_is_back() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    lend_for_the_site(&bench, &id);

    land(&bench, &id, SIGN_IN_PAGE);
    let away = answer(&bench.send(&id, "get", 3, get_options()));
    assert_eq!(away["error"], Value::Null, "{away}");

    land(&bench, &id, LENT_SITE);
    let touches = bench.touches();
    let back = answer(&bench.send(&id, "get", 4, get_options()));
    assert_eq!(back["error"], NOT_ALLOWED);
    assert_eq!(bench.touches(), touches);
}

#[test]
fn a_ceremony_open_while_the_lent_tab_comes_back_ends_with_no_answer() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    lend_for_the_site(&bench, &id);
    land(&bench, &id, SIGN_IN_PAGE);
    let waiting = bench.held_get(&id);

    land(&bench, &id, LENT_SITE);

    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&id).passkey_ask, None);
}

fn mark_sign_in(app: &App<MockRuntime>, tab_id: &str, is_at_sign_in: bool) {
    let lend = app
        .state::<BrowserRegistry>()
        .lend_of(tab_id)
        .expect("lent");
    note_sign_in(app.handle(), &lend, is_at_sign_in);
}

#[test]
fn a_sign_in_page_of_the_lent_site_takes_a_passkey_until_the_mark_goes() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    lend_for_the_site(&bench, &id);
    land(&bench, &id, LENT_SITE);
    mark_sign_in(&bench.app, &id, true);
    let signed = answer(&bench.send(&id, "get", 3, get_options()));
    assert_eq!(signed["error"], Value::Null, "{signed}");
    let waiting = bench.held_get(&id);

    mark_sign_in(&bench.app, &id, false);

    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    let touches = bench.touches();
    let after = answer(&bench.send(&id, "get", 5, get_options()));
    assert_eq!(after["error"], NOT_ALLOWED);
    assert_eq!(bench.touches(), touches);
}

#[test]
fn a_notice_goodboy_cannot_serve_stays_while_the_lend_changes() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    lend_tab(
        &webview(&app, "main"),
        LendParams {
            tab_id: &id,
            session_id: SESSION,
            site: Some(LENT_SITE),
            start: None,
            is_covered: false,
            is_serving: true,
        },
    )
    .expect("lends");
    land_in(&app, &id, LENT_SITE);
    let registry = app.state::<BrowserRegistry>();
    registry.mark_passkey_blocked(&id).expect("marks");

    mark_sign_in(&app, &id, true);
    mark_sign_in(&app, &id, false);

    assert!(registry.facts(&id).expect("open").is_passkey_blocked);
}

#[test]
fn a_window_that_is_not_in_front_asks_for_no_touch() {
    let bench = bench();
    let behind = open(&bench.app, "win-2", SESSION);
    assert_eq!(
        answer(&bench.send(&behind, "create", 1, create_options("dana")))["error"],
        NOT_ALLOWED
    );
    let id = open(&bench.app, "main", SESSION);
    bench.is_front.store(false, Ordering::SeqCst);
    assert_eq!(
        answer(&bench.send(&id, "create", 1, create_options("dana")))["error"],
        NOT_ALLOWED
    );
    assert_eq!(
        answer(&bench.send("gone", "create", 1, create_options("dana")))["error"],
        NOT_ALLOWED
    );
    assert_eq!(bench.touches(), 0);
    assert_eq!(bench.rows(), 0);
}

#[test]
fn a_passkey_goodboy_does_not_have_shows_the_notice_until_dismissed() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let other = open(&bench.app, "main", SESSION);
    let waiting = bench.send(&id, "get", 1, get_options());
    wait_until(|| bench.facts(&id).passkey_ask == WAITING);
    assert_eq!(bench.facts(&other).passkey_ask, None);
    let dismissed = dismiss_passkey(&webview(&bench.app, "main"), &id).expect("dismisses");
    assert_eq!(dismissed.passkey_ask, None);
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(
        refusal(dismiss_passkey(&webview(&bench.app, "main"), "gone")),
        TAB_GONE
    );
}

#[test]
fn a_miss_is_not_answered_until_the_person_or_the_wait_ends_it() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let waiting = bench.send(&id, "get", 1, get_options());
    wait_until(|| bench.facts(&id).passkey_ask == WAITING);
    assert_eq!(
        waiting.recv_timeout(Duration::from_millis(150)),
        Err(RecvTimeoutError::Timeout)
    );
    assert_eq!(bench.touches(), 0);
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("dismisses");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&id).passkey_ask, None);
}

#[test]
fn a_miss_nobody_ends_is_answered_after_the_short_wait_and_takes_its_bar_along() {
    let bench = bench_paced(Pace {
        miss_hold: short_hold,
        ..UNPACED
    });
    let id = open(&bench.app, "main", SESSION);
    let asked = Instant::now();
    let refused = answer(&bench.send(&id, "get", 1, get_options()));
    assert!(asked.elapsed() >= short_hold());
    assert_eq!(refused["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&id).passkey_ask, None);
    assert!(answer(&bench.send(&id, "create", 2, create_options("dana")))["created"].is_object());
}

#[test]
fn a_miss_a_match_and_a_choice_all_leave_the_page_waiting() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let is_waiting = |answers: &Receiver<String>| {
        answers.recv_timeout(Duration::from_millis(100)) == Err(RecvTimeoutError::Timeout)
    };
    let end = |answers: &Receiver<String>, ask: u64| {
        answer(&bench.send(&id, "abort", ask, Value::Null));
        assert_eq!(answer(answers)["error"], NOT_ALLOWED);
    };
    let miss = bench.send(&id, "get", 1, get_options());
    assert!(is_waiting(&miss));
    end(&miss, 1);
    bench.create(&id, "dana");
    let mut unknown = get_options();
    unknown["allow"] = json!([{ "id": "YQ", "transports": ["internal"] }]);
    let named_miss = bench.send(&id, "get", 2, unknown);
    assert!(is_waiting(&named_miss));
    end(&named_miss, 2);
    let touches = bench.touches();
    bench.set_touch(Touch::HeldUntilTheEnd);
    let matched = bench.send(&id, "get", 3, get_options());
    assert!(is_waiting(&matched));
    assert_eq!(bench.touches(), touches + 1);
    end(&matched, 3);
    bench.steer(&id);
    bench.set_touch(Touch::Given);
    bench.create(&id, "mara");
    let choice = bench.send(&id, "get", 4, get_options());
    assert!(is_waiting(&choice));
    end(&choice, 4);
}

#[test]
fn a_match_and_a_miss_tell_the_page_the_same_over_four_asks() {
    let refused =
        |timing: Timing, has_bar: bool| (json!({ "error": NOT_ALLOWED }), timing, has_bar);
    let counted = vec![refused(Timing::AfterAWait, false); 4];
    let quieted = vec![
        refused(Timing::AfterAWait, false),
        refused(Timing::AtOnce, true),
        refused(Timing::AtOnce, false),
        refused(Timing::AtOnce, false),
    ];
    for leave in [
        Leave::AbortAtOnce,
        Leave::Dismiss,
        Leave::Timeout,
        Leave::ChooserLeft,
    ] {
        let limit = match leave {
            Leave::Timeout => short_limit,
            _ => timeout_of,
        };
        let accounts = match leave {
            Leave::ChooserLeft => 2,
            _ => 1,
        };
        for (quiet, expected) in [(UNPACED.quiet, &counted), (QUIET.quiet, &quieted)] {
            let pace = Pace {
                quiet,
                limit,
                ..UNPACED
            };
            let miss = four_asks(pace, leave, 0);
            let matched = four_asks(pace, leave, accounts);
            assert_eq!(page_sees(&miss), page_sees(&matched), "{leave:?}");
            assert_eq!(&page_sees(&miss), expected, "{leave:?}");
            if quiet.is_zero() {
                assert_eq!(person_sees(&miss), ["missing"; 4], "{leave:?}");
                let first = match leave {
                    Leave::ChooserLeft => "choose",
                    _ => "touch",
                };
                assert_eq!(
                    person_sees(&matched),
                    [first, first, "repeated", "repeated"],
                    "{leave:?}"
                );
            }
        }
    }
}

#[test]
fn a_miss_that_ends_alone_counts_like_any_other_ask_left_unanswered() {
    let bench = bench_paced(Pace {
        miss_hold: short_hold,
        ..UNPACED
    });
    let id = open(&bench.app, "main", SESSION);
    for ask in [1, 2] {
        assert_eq!(
            answer(&bench.send(&id, "get", ask, get_options()))["error"],
            NOT_ALLOWED
        );
        assert_eq!(bench.ask_kind(&id), Value::Null);
    }
    let waiting = bench.send(&id, "get", 3, get_options());
    wait_until(|| bench.facts(&id).passkey_ask == WAITING);
    assert_eq!(
        waiting.recv_timeout(short_hold() * 3),
        Err(RecvTimeoutError::Timeout),
        "a third miss waits for the person, as a third match does"
    );
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("skips");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&id).passkey_ask, None);
    assert_eq!(bench.touches(), 0);
}

#[test]
fn an_ask_right_after_a_skipped_one_is_refused_at_once_and_says_so() {
    let bench = bench_paced(QUIET);
    let id = open(&bench.app, "main", SESSION);
    let waiting = bench.send(&id, "get", 1, get_options());
    wait_until(|| bench.facts(&id).passkey_ask == WAITING);
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("skips");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&id).passkey_ask, None);

    for ask in 2..=100 {
        let refused = answer(&bench.send(&id, "get", ask, get_options()));
        assert_eq!(refused["error"], NOT_ALLOWED);
    }

    wait_until(|| bench.facts(&id).passkey_ask == ANSWERED);
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("closes");
    assert_eq!(bench.facts(&id).passkey_ask, None);
    for ask in 101..=110 {
        answer(&bench.send(&id, "get", ask, get_options()));
    }
    assert!(!bench.has_bar_after(&id), "one bar for one ended ask");
}

#[test]
fn an_ask_right_after_a_cancelled_touch_says_so_and_the_bar_goes_by_itself() {
    let bench = bench_paced(Pace {
        refusal_shown: Duration::from_millis(300),
        ..QUIET
    });
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    bench.cancel_get(&id, 2);
    assert_eq!(bench.facts(&id).passkey_ask, None);
    let touches = bench.touches();
    let refused = answer(&bench.send(&id, "get", 3, get_options()));
    assert_eq!(refused["error"], NOT_ALLOWED);
    wait_until(|| bench.facts(&id).passkey_ask == Some(PasskeyAsk::TooSoon));
    assert_eq!(bench.touches(), touches);
    wait_until(|| bench.facts(&id).passkey_ask.is_none());
}

#[test]
fn a_bar_that_goes_by_itself_leaves_one_that_waits() {
    let bench = bench_paced(Pace {
        refusal_shown: Duration::from_millis(100),
        ..QUIET
    });
    let id = open(&bench.app, "main", SESSION);
    let mut keys_only = get_options();
    keys_only["allow"] = json!([{ "id": "YQ", "transports": ["usb"] }]);
    let waits = Some(PasskeyAsk::Unsupported { is_waiting: true });
    let first = bench.send(&id, "get", 1, keys_only.clone());
    wait_until(|| bench.facts(&id).passkey_ask == waits);
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("skips");
    answer(&first);
    answer(&bench.send(&id, "get", 2, keys_only.clone()));
    wait_until(|| bench.facts(&id).passkey_ask.is_some());
    bench.steer(&id);
    let second = bench.send(&id, "get", 3, keys_only);
    wait_until(|| bench.facts(&id).passkey_ask == waits);
    std::thread::sleep(Duration::from_millis(250));
    assert_eq!(bench.facts(&id).passkey_ask, waits);
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("skips");
    answer(&second);
    assert!(!bench.facts(&id).is_passkey_blocked);
}

#[test]
fn a_touch_shows_a_bar_that_leaves_with_the_answer() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    let waiting = bench.held_get(&id);
    let site = "harborline.test".to_string();
    assert_eq!(
        bench.facts(&id).passkey_ask,
        Some(PasskeyAsk::Touch { site })
    );
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("skips");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&id).passkey_ask, None);
}

#[test]
fn a_passkey_of_a_sibling_host_changes_nothing_on_the_third_ask() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    assert!(bench.create_at(&id, "app.harborline.test")["created"].is_object());
    for ask in 1..=3 {
        let waiting = bench.send(&id, "get", ask, get_options());
        wait_until(|| bench.facts(&id).passkey_ask == WAITING);
        dismiss_passkey(&webview(&bench.app, "main"), &id).expect("skips");
        assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    }
}

#[test]
fn a_page_that_cancels_and_asks_again_at_once_keeps_a_true_bar() {
    let bench = bench_paced(QUIET);
    let id = open(&bench.app, "main", SESSION);
    let first = bench.send(&id, "get", 1, get_options());
    wait_until(|| bench.facts(&id).passkey_ask == WAITING);
    answer(&bench.send(&id, "abort", 1, Value::Null));
    assert_eq!(answer(&first)["error"], NOT_ALLOWED);
    let second = bench.send(&id, "get", 2, get_options());
    assert_eq!(answer(&second)["error"], NOT_ALLOWED);
    wait_until(|| bench.facts(&id).passkey_ask == ANSWERED);
    assert!(bench.has_bar_after(&id), "the bar stays");
}

#[test]
fn a_page_that_cancels_takes_its_bar_away_with_the_answer() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let waiting = bench.send(&id, "get", 1, get_options());
    wait_until(|| bench.facts(&id).passkey_ask == WAITING);
    answer(&bench.send(&id, "abort", 1, Value::Null));
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&id).passkey_ask, None);
}

#[test]
fn a_second_ask_beside_a_held_one_leaves_the_bar_that_waits() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let waiting = bench.send(&id, "get", 1, get_options());
    wait_until(|| bench.facts(&id).passkey_ask == WAITING);
    assert_eq!(
        answer(&bench.send(&id, "get", 2, get_options()))["error"],
        NOT_ALLOWED
    );
    assert_eq!(bench.facts(&id).passkey_ask, WAITING);
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("skips");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
}

#[test]
fn a_page_that_leaves_while_the_bar_shows_takes_it_along() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let waiting = bench.send(&id, "get", 1, get_options());
    wait_until(|| bench.facts(&id).passkey_ask == WAITING);
    land(&bench, &id, "https://northwind.test/");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    std::thread::sleep(Duration::from_millis(50));
    assert_eq!(bench.facts(&id).passkey_ask, None);
}

#[test]
fn a_repeated_create_with_no_passkey_held_can_still_go_on() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.set_touch(Touch::Cancelled);
    for ask in [1, 2] {
        answer(&bench.send(&id, "create", ask, create_options("dana")));
    }
    bench.set_touch(Touch::Given);
    let waiting = bench.send(&id, "create", 3, create_options("dana"));
    wait_until(|| bench.ask_kind(&id) == "repeated");
    ask_passkey_again(&webview(&bench.app, "main"), &id).expect("asks again");
    assert!(answer(&waiting)["created"].is_object());
}

const OFFER_SIGN_IN: &str = "accounts.google.com";
const SIGNED_IN: &str = "https://mail.google.com/mail/u/0/";

fn skip_at(bench: &Bench, tab_id: &str, host: &str) {
    let message = json!({
        "kind": "get",
        "ask": 1,
        "options": { "challenge": "YQ", "allow": [] },
    });
    let waiting = bench.send_in(tab_id, page(host), message);
    wait_until(|| bench.facts(tab_id).passkey_ask == WAITING);
    dismiss_passkey(&webview(&bench.app, "main"), tab_id).expect("skips");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
}

fn has_offer(bench: &Bench, tab_id: &str) -> bool {
    bench.facts(tab_id).passkey_offer.is_some()
}

#[test]
fn offers_a_passkey_once_a_skipped_sign_in_lands_on_a_signed_in_page() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    land(&bench, &id, SIGNED_IN);
    assert!(!has_offer(&bench, &id), "nothing was skipped");
    skip_at(&bench, &id, OFFER_SIGN_IN);
    for url in [
        "https://accounts.google.com/v3/signin/challenge/pwd",
        "https://myaccount.google.com/intro",
        "https://mail.google.com.acme.test/mail/u/0/",
        "https://harborline.test/",
    ] {
        land(&bench, &id, url);
        assert!(!has_offer(&bench, &id), "{url}");
    }
    land(
        &bench,
        &id,
        "https://mail.google.com/mail/u/0/?continue=https://acme.test/passkeys",
    );
    assert_eq!(bench.facts(&id).passkey_offer, Some(OFFER));
    land(&bench, &id, "https://harborline.test/");
    assert!(!has_offer(&bench, &id));
}

#[test]
fn a_miss_the_person_did_not_skip_owes_no_offer() {
    let bench = bench_paced(Pace {
        miss_hold: short_hold,
        ..UNPACED
    });
    let ask = json!({
        "kind": "get",
        "ask": 1,
        "options": { "challenge": "YQ", "allow": [] },
    });
    let alone = open(&bench.app, "main", SESSION);
    answer(&bench.send_in(&alone, page(OFFER_SIGN_IN), ask.clone()));
    land(&bench, &alone, SIGNED_IN);
    assert!(!has_offer(&bench, &alone));
    let left = open(&bench.app, "main", SESSION);
    let waiting = bench.send_in(&left, page(OFFER_SIGN_IN), ask);
    answer(&bench.send(&left, "abort", 1, Value::Null));
    answer(&waiting);
    land(&bench, &left, SIGNED_IN);
    assert!(!has_offer(&bench, &left));
}

#[test]
fn a_skip_at_a_lookalike_or_another_site_owes_no_offer() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    for host in ["accounts.google.com.acme.test", "login.harborline.test"] {
        skip_at(&bench, &id, host);
        land(&bench, &id, SIGNED_IN);
        assert!(!has_offer(&bench, &id), "{host}");
    }
}

#[test]
fn a_popup_never_carries_the_offer_and_the_tab_that_stays_does() {
    let bench = bench();
    let opener = open(&bench.app, "main", SESSION);
    let mut popup = OpenTab::at(
        SESSION,
        northwind(),
        url("https://accounts.google.com/"),
        PANE,
        true,
    );
    popup.opener_id = Some(&opener);
    let popup = open_tab(&window(&bench.app, "main"), popup)
        .expect("opens")
        .id;
    skip_at(&bench, &popup, OFFER_SIGN_IN);
    land(&bench, &popup, SIGNED_IN);
    assert!(!has_offer(&bench, &popup));
    close_tab(bench.app.handle(), &popup).expect("closes");
    assert!(!has_offer(&bench, &opener));
    land(&bench, &opener, SIGNED_IN);
    assert!(has_offer(&bench, &opener));
}

#[test]
fn a_popup_that_closes_with_its_bar_up_answers_and_leaves_the_opener_alone() {
    let bench = bench();
    let opener = open(&bench.app, "main", SESSION);
    let popup = open(&bench.app, "main", SESSION);
    let waiting = bench.send(&popup, "get", 1, get_options());
    wait_until(|| bench.facts(&popup).passkey_ask == WAITING);
    close_tab(bench.app.handle(), &popup).expect("closes");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&opener).passkey_ask, None);
}

#[test]
fn the_page_that_adds_a_passkey_ends_the_offer_in_every_window() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let other = open(&bench.app, "win-2", SESSION);
    skip_at(&bench, &id, OFFER_SIGN_IN);
    land(&bench, &id, SIGNED_IN);
    land(&bench, &other, SIGNED_IN);
    assert!(has_offer(&bench, &id) && has_offer(&bench, &other));
    land(
        &bench,
        &id,
        "https://myaccount.google.com/signinoptions/passkeys",
    );
    assert!(!has_offer(&bench, &id));
    assert!(!has_offer(&bench, &other));
    land(&bench, &other, SIGNED_IN);
    assert!(!has_offer(&bench, &other));
}

#[test]
fn an_ask_refused_because_another_tab_waits_says_where() {
    let bench = bench();
    let first = open(&bench.app, "main", SESSION);
    let second = open(&bench.app, "main", SESSION);
    bench.create(&first, "dana");
    let waiting = bench.held_get(&first);
    assert_eq!(
        answer(&bench.send(&second, "get", 1, get_options()))["error"],
        NOT_ALLOWED
    );
    wait_until(|| bench.facts(&second).passkey_ask == Some(PasskeyAsk::Elsewhere));
    dismiss_passkey(&webview(&bench.app, "main"), &second).expect("closes");
    answer(&bench.send(&second, "get", 2, get_options()));
    assert!(!bench.has_bar_after(&second), "one bar for one waiting ask");
    answer(&bench.send(&first, "abort", 2, Value::Null));
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
}

#[test]
fn the_bar_about_another_tab_goes_when_that_tab_is_done() {
    let bench = bench();
    let first = open(&bench.app, "main", SESSION);
    let second = open(&bench.app, "main", SESSION);
    bench.create(&first, "dana");
    let waiting = bench.held_get(&first);
    answer(&bench.send(&second, "get", 1, get_options()));
    wait_until(|| bench.facts(&second).passkey_ask == Some(PasskeyAsk::Elsewhere));
    answer(&bench.send(&first, "abort", 2, Value::Null));
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    wait_until(|| bench.facts(&second).passkey_ask.is_none());
    bench.set_touch(Touch::Given);
    assert!(answer(&bench.send(&second, "get", 2, get_options()))["asserted"].is_object());
    assert_eq!(bench.facts(&second).passkey_ask, None);
}

#[test]
fn a_page_that_reloads_itself_keeps_its_count() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    for _ in 0..2 {
        let waiting = bench.held_get(&id);
        bench.reload_by_the_page(&id);
        assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    }
    let touches = bench.touches();
    let waiting = bench.send(&id, "get", 4, get_options());
    wait_until(|| bench.ask_kind(&id) == "repeated");
    assert_eq!(bench.touches(), touches);
    bench.reload_by_the_page(&id);
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.ask_kind(&id), Value::Null);
}

#[test]
fn a_page_that_reloads_itself_stays_quiet_and_another_site_does_not() {
    let bench = bench_paced(QUIET);
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    bench.cancel_get(&id, 2);
    bench.reload_by_the_page(&id);
    let touches = bench.touches();
    bench.set_touch(Touch::Given);
    assert_eq!(
        answer(&bench.send(&id, "get", 3, get_options()))["error"],
        NOT_ALLOWED
    );
    assert_eq!(
        bench.create_at(&id, "app.harborline.test")["error"],
        NOT_ALLOWED
    );
    assert_eq!(bench.touches(), touches);
    assert!(bench.create_at(&id, "northwind.test")["created"].is_object());
    let other = open(&bench.app, "main", SESSION);
    assert!(answer(&bench.send(&other, "get", 1, get_options()))["asserted"].is_object());
}

#[test]
fn only_the_owning_window_starts_the_count_again_and_a_tab_page_never_does() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    bench.cancel_get(&id, 2);
    bench.cancel_get(&id, 3);
    let page = bench
        .app
        .get_webview(&label_of(&id))
        .expect("child webview");
    assert_eq!(refusal(steered_tab(&page, &id)), BROWSER_CALLER);
    assert!(steered_tab(&webview(&bench.app, "win-2"), &id).is_err());
    let waiting = bench.send(&id, "get", 4, get_options());
    wait_until(|| bench.ask_kind(&id) == "repeated");
    bench.steer(&id);
    answer(&bench.send(&id, "abort", 4, Value::Null));
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    bench.set_touch(Touch::Given);
    assert!(answer(&bench.send(&id, "get", 5, get_options()))["asserted"].is_object());
}

#[test]
fn an_ask_from_another_tab_ends_a_held_miss() {
    let bench = bench();
    let first = open(&bench.app, "main", SESSION);
    let second = open(&bench.app, "main", SESSION);
    let held = bench.send(&first, "get", 1, get_options());
    wait_until(|| bench.ask_kind(&first) == "missing");
    assert_eq!(
        answer(&bench.send(&first, "get", 2, get_options()))["error"],
        NOT_ALLOWED
    );
    assert_eq!(
        held.recv_timeout(Duration::from_millis(100)),
        Err(RecvTimeoutError::Timeout)
    );
    assert!(bench.create(&second, "dana")["created"].is_object());
    assert_eq!(answer(&held)["error"], NOT_ALLOWED);
    assert_eq!(bench.ask_kind(&first), Value::Null);
    assert_eq!(bench.rows(), 1);
}

#[test]
fn an_ask_from_another_tab_never_ends_a_choice() {
    let bench = bench();
    let first = open(&bench.app, "main", SESSION);
    let second = open(&bench.app, "main", SESSION);
    bench.create(&first, "dana");
    bench.create(&first, "mara");
    let choosing = bench.send(&first, "get", 3, get_options());
    wait_until(|| bench.ask_kind(&first) == "choose");
    assert_eq!(
        answer(&bench.send(&second, "create", 1, create_options("nora")))["error"],
        NOT_ALLOWED
    );
    assert_eq!(bench.ask_kind(&first), "choose");
    dismiss_passkey(&webview(&bench.app, "main"), &first).expect("dismisses");
    assert_eq!(answer(&choosing)["error"], NOT_ALLOWED);
    assert_eq!(bench.rows(), 2);
}

#[test]
fn right_after_a_cancel_the_same_site_is_refused_with_no_prompt() {
    let bench = bench_paced(QUIET);
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    bench.cancel_get(&id, 2);
    let touches = bench.touches();
    bench.set_touch(Touch::Given);
    assert_eq!(
        answer(&bench.send(&id, "get", 3, get_options()))["error"],
        NOT_ALLOWED
    );
    assert_eq!(
        answer(&bench.send(&id, "create", 4, create_options("mara")))["error"],
        NOT_ALLOWED
    );
    assert_eq!(bench.touches(), touches);
    assert!(!bench.facts(&id).is_passkey_blocked);
    bench.steer(&id);
    assert!(answer(&bench.send(&id, "get", 5, get_options()))["asserted"].is_object());
}

#[test]
fn after_two_cancels_the_next_ask_waits_for_ask_again_and_shows_no_prompt() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    bench.cancel_get(&id, 2);
    assert_eq!(bench.ask_kind(&id), Value::Null);
    bench.cancel_get(&id, 3);
    let touches = bench.touches();
    bench.set_touch(Touch::Given);
    let waiting = bench.send(&id, "get", 4, get_options());
    wait_until(|| bench.ask_kind(&id) == "repeated");
    assert_eq!(
        waiting.recv_timeout(Duration::from_millis(100)),
        Err(RecvTimeoutError::Timeout)
    );
    assert_eq!(bench.touches(), touches);
    ask_passkey_again(&webview(&bench.app, "main"), &id).expect("asks again");
    assert!(answer(&waiting)["asserted"].is_object());
    assert_eq!(bench.touches(), touches + 1);
    assert_eq!(bench.ask_kind(&id), Value::Null);
    bench.cancel_get(&id, 5);
    assert_eq!(bench.ask_kind(&id), Value::Null);
}

#[test]
fn dismissing_the_repeated_ask_refuses_it_and_a_reload_by_the_person_starts_again() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    bench.cancel_get(&id, 2);
    bench.cancel_get(&id, 3);
    let touches = bench.touches();
    bench.set_touch(Touch::Given);
    let waiting = bench.send(&id, "create", 4, create_options("mara"));
    wait_until(|| bench.ask_kind(&id) == "repeated");
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("dismisses");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.touches(), touches);
    assert_eq!(bench.rows(), 1);
    let again = bench.send(&id, "get", 5, get_options());
    wait_until(|| bench.ask_kind(&id) == "repeated");
    bench.steer(&id);
    bench.reload_by_the_page(&id);
    assert_eq!(answer(&again)["error"], NOT_ALLOWED);
    assert_eq!(bench.ask_kind(&id), Value::Null);
    assert!(answer(&bench.send(&id, "get", 6, get_options()))["asserted"].is_object());
    assert_eq!(bench.touches(), touches + 1);
}

#[test]
fn a_page_that_aborts_its_own_prompt_twice_is_counted_like_a_cancel() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    for _ in 0..2 {
        let waiting = bench.held_get(&id);
        answer(&bench.send(&id, "abort", 2, Value::Null));
        assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    }
    let touches = bench.touches();
    let waiting = bench.send(&id, "get", 4, get_options());
    wait_until(|| bench.ask_kind(&id) == "repeated");
    assert_eq!(bench.touches(), touches);
    answer(&bench.send(&id, "abort", 4, Value::Null));
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
}

#[test]
fn only_the_owning_window_asks_again_and_a_tab_page_never_does() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    bench.cancel_get(&id, 2);
    bench.cancel_get(&id, 3);
    let touches = bench.touches();
    bench.set_touch(Touch::Given);
    let waiting = bench.send(&id, "get", 4, get_options());
    wait_until(|| bench.ask_kind(&id) == "repeated");
    let page = bench
        .app
        .get_webview(&label_of(&id))
        .expect("child webview");
    assert_eq!(refusal(ask_passkey_again(&page, &id)), BROWSER_CALLER);
    assert!(ask_passkey_again(&webview(&bench.app, "win-2"), &id).is_err());
    assert_eq!(
        waiting.recv_timeout(Duration::from_millis(100)),
        Err(RecvTimeoutError::Timeout)
    );
    assert_eq!(bench.touches(), touches);
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("dismisses");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
}

#[test]
fn an_inner_frame_cannot_end_the_ask_of_the_page_around_it() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    let waiting = bench.held_get(&id);
    assert_eq!(
        answer(&bench.send_from(&id, "abort", 2, Value::Null, false)),
        Value::Null
    );
    assert_eq!(
        waiting.recv_timeout(Duration::from_millis(100)),
        Err(RecvTimeoutError::Timeout)
    );
    answer(&bench.send(&id, "abort", 2, Value::Null));
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
}

#[test]
fn an_inner_frame_raises_the_browser_notice_once_per_document() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let ask_from_frame = || {
        answer(&bench.send_from(&id, "create", 1, create_options("dana"), false))["error"].clone()
    };
    assert_eq!(ask_from_frame(), NOT_ALLOWED);
    assert!(bench.facts(&id).is_passkey_blocked);
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("dismisses");
    assert_eq!(ask_from_frame(), NOT_ALLOWED);
    assert!(!bench.facts(&id).is_passkey_blocked);
    report_load(
        bench.app.handle(),
        &id,
        LoadPhase::Started,
        "https://login.harborline.test/next",
    );
    assert_eq!(ask_from_frame(), NOT_ALLOWED);
    assert!(bench.facts(&id).is_passkey_blocked);
    assert_eq!(bench.touches(), 0);
}

#[test]
fn a_request_for_a_security_key_shows_the_browser_notice() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let mut options = create_options("dana");
    options["attachment"] = Value::from("cross-platform");
    assert_eq!(
        answer(&bench.send(&id, "create", 1, options))["error"],
        NOT_ALLOWED
    );
    assert!(bench.facts(&id).is_passkey_blocked);
    assert_eq!(bench.facts(&id).passkey_ask, None);
    let cleared = dismiss_passkey(&webview(&bench.app, "main"), &id).expect("dismisses");
    assert!(!cleared.is_passkey_blocked);
}

#[test]
fn two_accounts_ask_which_above_the_tab_and_sign_with_the_chosen_one() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    let mara = bench.create(&id, "mara");
    let chosen = mara["created"]["credentialId"]
        .as_str()
        .unwrap()
        .to_string();
    let touches = bench.touches();
    let waiting = bench.send(&id, "get", 3, get_options());
    wait_until(|| bench.facts(&id).passkey_ask.is_some());
    let Some(PasskeyAsk::Choose { site, accounts }) = bench.facts(&id).passkey_ask else {
        panic!("no choice shown");
    };
    assert_eq!(site, "harborline.test");
    let names: Vec<&str> = accounts
        .iter()
        .map(|account| account.name.as_str())
        .collect();
    assert_eq!(names, ["dana@harborline.test", "mara@harborline.test"]);
    assert_eq!(bench.touches(), touches);
    choose_passkey(&webview(&bench.app, "main"), &id, &chosen).expect("chooses");
    assert_eq!(answer(&waiting)["asserted"]["credentialId"], chosen);
    assert_eq!(bench.touches(), touches + 1);
    assert_eq!(bench.facts(&id).passkey_ask, None);
}

#[test]
fn dismissing_the_choice_cancels_the_sign_in_with_no_touch() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    bench.create(&id, "mara");
    let touches = bench.touches();
    let waiting = bench.send(&id, "get", 3, get_options());
    wait_until(|| bench.facts(&id).passkey_ask.is_some());
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("dismisses");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
    assert_eq!(bench.touches(), touches);
    assert_eq!(bench.facts(&id).passkey_ask, None);
}

#[test]
fn only_the_owning_window_chooses_and_a_tab_page_never_does() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.create(&id, "dana");
    bench.create(&id, "mara");
    let waiting = bench.send(&id, "get", 3, get_options());
    wait_until(|| bench.facts(&id).passkey_ask.is_some());
    let page = bench
        .app
        .get_webview(&label_of(&id))
        .expect("child webview");
    assert_eq!(refusal(choose_passkey(&page, &id, "any")), BROWSER_CALLER);
    assert!(choose_passkey(&webview(&bench.app, "win-2"), &id, "any").is_err());
    assert_eq!(
        waiting.recv_timeout(Duration::from_millis(100)),
        Err(RecvTimeoutError::Timeout)
    );
    dismiss_passkey(&webview(&bench.app, "main"), &id).expect("dismisses");
    assert_eq!(answer(&waiting)["error"], NOT_ALLOWED);
}

#[test]
fn a_cancelled_touch_shows_no_notice() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    bench.set_touch(Touch::Cancelled);
    assert_eq!(
        answer(&bench.send(&id, "create", 1, create_options("dana")))["error"],
        NOT_ALLOWED
    );
    assert_eq!(bench.facts(&id).passkey_ask, None);
    assert!(!bench.facts(&id).is_passkey_blocked);
    assert_eq!(bench.rows(), 0);
}

#[test]
fn lists_and_removes_passkeys_for_a_window_and_never_for_a_tab_page() {
    let bench = bench();
    let id = open(&bench.app, "main", SESSION);
    let created = bench.create(&id, "dana");
    let credential_id = created["created"]["credentialId"].as_str().unwrap();
    let main = webview(&bench.app, "main");
    let rows = list_passkeys(&main).expect("lists");
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0].site, "harborline.test");
    assert_eq!(rows[0].account, "dana@harborline.test");
    assert_eq!(
        list_passkeys(&webview(&bench.app, "win-2")).expect("lists"),
        rows
    );
    let page = bench
        .app
        .get_webview(&label_of(&id))
        .expect("child webview");
    assert_eq!(refusal(list_passkeys(&page)), BROWSER_CALLER);
    assert_eq!(
        refusal(remove_passkey(&page, credential_id)),
        BROWSER_CALLER
    );
    assert_eq!(bench.rows(), 1);
    assert!(remove_passkey(&main, credential_id)
        .expect("removes")
        .is_empty());
    let after = bench.send(&id, "get", 2, get_options());
    wait_until(|| bench.facts(&id).passkey_ask == WAITING);
    answer(&bench.send(&id, "abort", 2, Value::Null));
    assert_eq!(answer(&after)["error"], NOT_ALLOWED);
}

#[test]
fn with_no_desk_a_passkey_ask_gets_the_browser_notice_and_no_answer() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    let body = json!({ "kind": "get", "ask": 1, "options": get_options() }).to_string();
    let (ask, answers) = page_ask(&body, page("login.harborline.test"));
    hear(app.handle(), &id, ask);
    assert!(is_left_unanswered(&answers));
    let facts = app
        .state::<BrowserRegistry>()
        .facts(&id)
        .expect("tab exists");
    assert!(facts.is_passkey_blocked);
    assert!(list_passkeys(&webview(&app, "main"))
        .expect("lists")
        .is_empty());
}

#[test]
fn no_agent_door_and_no_other_module_names_a_passkey() {
    let outside: Vec<String> = production_hits(&["passkey", "Passkey"], &[])
        .into_iter()
        .filter(|hit| {
            !hit.starts_with("browser/")
                && !hit.starts_with("platform/")
                && !hit.starts_with("lib.rs:")
        })
        .collect();
    assert!(outside.is_empty(), "{outside:?}");
    for door in [
        include_str!("../lend_bridge.rs"),
        include_str!("../lend_read.rs"),
        include_str!("../page_read.rs"),
        include_str!("../console_text.rs"),
    ] {
        assert!(!door.to_lowercase().contains("passkey"));
    }
}
