use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::sync::Arc;
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tauri::test::MockRuntime;
use tauri::{App, Manager};

use super::BrowserRegistry;
use super::{app_with_windows, open, webview};
use crate::browser::commands::{choose_passkey, dismiss_passkey, list_passkeys, remove_passkey};
use crate::browser::guard::label_of;
use crate::browser::host::close_tab;
use crate::browser::lend::{lend_tab, LendParams};
use crate::browser::lifecycle::hide_tab;
use crate::browser::load::{report_load, LoadPhase};
use crate::browser::passkey::test_support::page_ask;
use crate::browser::passkey_ceremony::test_support::{
    create_options, get_options, listed, page, SoftAuthenticator, Touch,
};
use crate::browser::passkey_desk::{DeskParts, PasskeyDesk};
use crate::browser::passkey_host::hear;
use crate::browser::passkey_store::test_support::scratch_store;
use crate::browser::reason::{BROWSER_CALLER, TAB_GONE};
use crate::browser::registry::{PasskeyAsk, TabFacts};
use crate::util::source_scan::production_hits;
use crate::util::{lock_or_recover, MessageError};

const SESSION: &str = "harborline";
const NOT_ALLOWED: &str = "NotAllowedError";
const PATIENCE: Duration = Duration::from_secs(10);

struct Bench {
    app: App<MockRuntime>,
    chip: Arc<SoftAuthenticator>,
    is_front: Arc<AtomicBool>,
}

fn bench() -> Bench {
    let app = app_with_windows(&["main", "win-2"]);
    let chip = Arc::new(SoftAuthenticator::with(Touch::Given));
    let is_front = Arc::new(AtomicBool::new(true));
    let front = Arc::clone(&is_front);
    app.manage(PasskeyDesk::of(DeskParts {
        store: scratch_store(),
        authenticator: Arc::clone(&chip) as _,
        is_public_suffix: listed,
        is_front: Box::new(move |label| label == "main" && front.load(Ordering::SeqCst)),
    }));
    Bench {
        app,
        chip,
        is_front,
    }
}

impl Bench {
    fn send(&self, tab_id: &str, kind: &str, ask: u64, options: Value) -> Receiver<String> {
        let body = json!({ "kind": kind, "ask": ask, "options": options }).to_string();
        let (ask, answers) = page_ask(&body, page("login.harborline.test"));
        hear(self.app.handle(), tab_id, ask);
        answers
    }

    fn create(&self, tab_id: &str, user: &str) -> Value {
        answer(&self.send(tab_id, "create", 1, create_options(user)))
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

fn wait_until(is_done: impl Fn() -> bool) {
    let started = Instant::now();
    while !is_done() {
        assert!(started.elapsed() < PATIENCE, "the wait ran out");
        std::thread::sleep(Duration::from_millis(5));
    }
}

fn answer(answers: &Receiver<String>) -> Value {
    let text = answers
        .recv_timeout(PATIENCE)
        .expect("the page is answered");
    serde_json::from_str(&text).expect("the answer is json")
}

fn is_left_unanswered(answers: &Receiver<String>) -> bool {
    answers.recv_timeout(PATIENCE) == Err(RecvTimeoutError::Disconnected)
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
    let refused = answer(&bench.send(&id, "get", 1, get_options()));
    assert_eq!(refused["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&id).passkey_ask, Some(PasskeyAsk::Missing));
    assert_eq!(bench.facts(&other).passkey_ask, None);
    let dismissed = dismiss_passkey(&webview(&bench.app, "main"), &id).expect("dismisses");
    assert_eq!(dismissed.passkey_ask, None);
    assert_eq!(
        refusal(dismiss_passkey(&webview(&bench.app, "main"), "gone")),
        TAB_GONE
    );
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
    let after = answer(&bench.send(&id, "get", 2, get_options()));
    assert_eq!(after["error"], NOT_ALLOWED);
    assert_eq!(bench.facts(&id).passkey_ask, Some(PasskeyAsk::Missing));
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
