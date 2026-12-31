use std::sync::{Arc, Mutex};

use tauri::test::MockRuntime;
use tauri::{App, Listener, Manager};

use super::{app_with_windows, open, webview, BrowserRegistry};
use crate::browser::host::close_tab;
use crate::browser::lend::{lend_tab, take_back, LendParams, TabLend, TAB_LEND_EVENT};
use crate::browser::lifecycle::hide_tab;
use crate::browser::load::{report_load, LoadPhase};
use crate::browser::reason::{NOT_WEB_ADDRESS, OTHER_SESSION, SITE_REFUSED, TAB_NOT_LIVE};
use crate::browser::registry::{LendRefusal, SiteLend};
use crate::browser::site_answers::{LendStart, StartAs};
use crate::util::MessageError;

const SESSION: &str = "harborline";
const SITE: &str = "https://acme.test";
const SIGN_IN: &str = "https://acme.okta.com/authorize";

fn lend_site(
    app: &App<MockRuntime>,
    tab_id: &str,
    session_id: &str,
    site: &str,
) -> Result<TabLend, MessageError> {
    lend_tab(
        &webview(app, "main"),
        LendParams {
            tab_id,
            session_id,
            site: Some(site),
            start: None,
            is_covered: false,
            is_serving: true,
        },
    )
}

fn hear(app: &App<MockRuntime>) -> Arc<Mutex<Vec<serde_json::Value>>> {
    let heard = Arc::new(Mutex::new(vec![]));
    let sink = Arc::clone(&heard);
    app.get_webview_window("main")
        .expect("window that holds the tab")
        .listen(TAB_LEND_EVENT, move |event| {
            sink.lock()
                .expect("sink")
                .push(serde_json::from_str(event.payload()).expect("payload is json"));
        });
    heard
}

fn arrive(app: &App<MockRuntime>, id: &str, address: &str) {
    report_load(app.handle(), id, LoadPhase::Started, address);
    report_load(app.handle(), id, LoadPhase::Finished, address);
}

fn lend_now(app: &App<MockRuntime>, id: &str) -> TabLend {
    app.state::<BrowserRegistry>().lend_of(id).expect("lent")
}

fn refusal(result: Result<TabLend, MessageError>) -> String {
    match result {
        Err(MessageError::Refused(code)) | Err(MessageError::Failed(code)) => code,
        Ok(lend) => panic!("lent: {lend:?}"),
    }
}

#[test]
fn lends_for_a_site_the_tab_is_not_on_yet_and_wakes_there() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    arrive(&app, &id, SIGN_IN);

    let lent = lend_site(&app, &id, SESSION, "https://acme.test/calendar?week=2").expect("lends");

    assert_eq!(lent.origin, SITE);
    assert!(lent.act.is_away);
    assert!(!lent.act.is_ready);
    assert_eq!(lent.act.can_act, cfg!(target_os = "macos"));

    arrive(&app, &id, "https://acme.test/calendar");
    let back = lend_now(&app, &id);
    assert!(!back.act.is_away);
    assert_eq!(back.generation, lent.generation);
}

#[test]
fn a_tab_that_has_not_landed_yet_is_not_away_and_not_ready() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);

    let lent = lend_site(&app, &id, SESSION, SITE).expect("lends");

    assert!(!lent.act.is_away);
    assert!(!lent.act.is_ready);
}

#[test]
fn says_a_sign_in_page_from_its_host_while_away() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    lend_site(&app, &id, SESSION, SITE).expect("lends");

    arrive(&app, &id, SIGN_IN);
    assert!(lend_now(&app, &id).act.is_at_sign_in);

    arrive(&app, &id, "https://acme.test/calendar");
    assert!(!lend_now(&app, &id).act.is_at_sign_in);
}

#[test]
fn a_load_that_ends_never_moves_the_lend_only_a_page_that_landed_does() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    lend_site(&app, &id, SESSION, SITE).expect("lends");
    let finish = |address| report_load(app.handle(), &id, LoadPhase::Finished, address);

    report_load(app.handle(), &id, LoadPhase::Started, SIGN_IN);
    finish("https://acme.test/calendar");
    assert!(lend_now(&app, &id).act.is_away);

    report_load(app.handle(), &id, LoadPhase::Started, SITE);
    finish(SIGN_IN);
    assert!(!lend_now(&app, &id).act.is_away);
}

#[test]
fn lending_the_same_site_again_is_the_same_lend_and_another_site_is_a_new_one() {
    let app = app_with_windows(&["main"]);
    let heard = hear(&app);
    let id = open(&app, "main", SESSION);
    let first = lend_site(&app, &id, SESSION, SITE).expect("lends");

    assert_eq!(
        lend_site(&app, &id, SESSION, SITE).ok(),
        Some(first.clone())
    );
    assert_eq!(heard.lock().expect("sink").len(), 1);

    let second = lend_site(&app, &id, SESSION, "https://northwind.test").expect("lends");
    assert!(second.generation > first.generation);
    let events = heard.lock().expect("sink");
    assert_eq!(events.len(), 3);
    assert_eq!(events[1]["state"], "ended");
    assert_eq!(events[1]["endReason"], "taken");
    assert_eq!(events[1]["generation"], first.generation);
    assert_eq!(events[2]["state"], "lent");
    assert_eq!(events[2]["generation"], second.generation);
}

fn covered(
    app: &App<MockRuntime>,
    tab_id: &str,
    session_id: &str,
    start: LendStart,
) -> Result<TabLend, MessageError> {
    lend_tab(
        &webview(app, "main"),
        LendParams {
            tab_id,
            session_id,
            site: Some(SITE),
            start: Some(start),
            is_covered: true,
            is_serving: true,
        },
    )
}

#[test]
fn the_wide_yes_covers_the_lend_it_started_and_a_lower_level_ends_it() {
    let app = app_with_windows(&["main"]);
    let heard = hear(&app);
    let tab = open(&app, "main", SESSION);

    let refused = covered(&app, &tab, SESSION, LendStart::Earlier);
    assert_eq!(refusal(refused), SITE_REFUSED);
    let lend = covered(&app, &tab, SESSION, LendStart::Hand).expect("lent");
    assert!(lend.is_covered && lend_now(&app, &tab).is_covered);
    let last = heard.lock().expect("sink").last().cloned().expect("event");
    assert_eq!(last["isCovered"], true);

    let registry = app.state::<BrowserRegistry>();
    assert!(registry.end_cover_of(&["northwind".to_string()]).is_empty());
    assert!(lend_now(&app, &tab).is_covered);
    assert_eq!(registry.end_cover_of(&[SESSION.to_string()]).len(), 1);
    assert!(!lend_now(&app, &tab).is_covered);
    let late = covered(&app, &tab, SESSION, LendStart::Earlier);
    assert_eq!(refusal(late), SITE_REFUSED);
}

#[test]
fn a_no_for_a_site_ends_every_lend_the_session_has_there() {
    let app = app_with_windows(&["main"]);
    let first = open(&app, "main", SESSION);
    let second = open(&app, "main", SESSION);
    let other = open(&app, "main", "northwind");
    covered(&app, &first, SESSION, LendStart::Hand).expect("lent");
    covered(&app, &second, SESSION, LendStart::Hand).expect("lent");
    covered(&app, &other, "northwind", LendStart::Hand).expect("lent");

    let registry = app.state::<BrowserRegistry>();
    registry.refuse_site(SESSION, SITE);

    assert!(registry.lend_of(&first).is_none());
    assert!(registry.lend_of(&second).is_none());
    assert!(registry.lend_of(&other).is_some());
}

#[test]
fn an_earlier_wide_yes_is_read_in_the_same_step_that_lends() {
    let app = app_with_windows(&["main"]);
    let first = open(&app, "main", SESSION);
    let next = open(&app, "main", SESSION);
    let registry = app.state::<BrowserRegistry>();
    let begin = || {
        let request = SiteLend {
            tab_id: &next,
            session_id: SESSION,
            site: SITE,
            can_act: true,
            now_ms: 9,
        };
        let asked = StartAs {
            start: Some(LendStart::Earlier),
            is_covered: true,
        };
        registry.begin_site_lend(request, asked)
    };

    covered(&app, &first, SESSION, LendStart::Hand).expect("lent");
    registry.end_cover_of(&[SESSION.to_string()]);
    assert_eq!(begin(), Err(LendRefusal::SiteRefused));

    covered(&app, &first, SESSION, LendStart::Hand).expect("lent");
    registry.refuse_site(SESSION, SITE);
    assert_eq!(begin(), Err(LendRefusal::SiteRefused));
    assert!(registry.lend_of(&next).is_none());

    covered(&app, &first, SESSION, LendStart::Hand).expect("lent");
    assert!(begin().expect("lent").0.is_covered);
}

#[test]
fn a_wide_yes_of_one_session_covers_nothing_in_another() {
    let app = app_with_windows(&["main"]);
    let tab = open(&app, "main", SESSION);
    let other = open(&app, "main", "northwind");
    covered(&app, &tab, SESSION, LendStart::Hand).expect("lent");

    let refused = covered(&app, &other, "northwind", LendStart::Earlier);
    assert_eq!(refusal(refused), SITE_REFUSED);
    let plain = lend_site(&app, &other, "northwind", SITE).expect("lent");
    assert!(!plain.is_covered);
}

#[test]
fn refuses_a_site_that_is_not_a_safe_web_address() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);

    for site in [
        "http://acme.test",
        "about:blank",
        "file:///work/harborline/plan.html",
        "javascript:alert(1)",
        "acme",
        "",
    ] {
        assert_eq!(
            refusal(lend_site(&app, &id, SESSION, site)),
            NOT_WEB_ADDRESS,
            "{site}"
        );
    }
    assert!(lend_site(&app, &id, SESSION, "http://localhost:5173").is_ok());
}

#[test]
fn refuses_a_site_lend_of_another_session_or_a_tab_that_sleeps() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    assert_eq!(
        refusal(lend_site(&app, &id, "cascadia", SITE)),
        OTHER_SESSION
    );

    hide_tab(app.handle(), &id, 100).expect("hides");
    assert_eq!(refusal(lend_site(&app, &id, SESSION, SITE)), TAB_NOT_LIVE);
}

#[test]
fn take_back_and_a_closed_tab_end_a_lend_that_is_away() {
    let app = app_with_windows(&["main"]);
    let heard = hear(&app);
    let taken = open(&app, "main", SESSION);
    let closed = open(&app, "main", SESSION);
    for id in [&taken, &closed] {
        lend_site(&app, id, SESSION, SITE).expect("lends");
        arrive(&app, id, SIGN_IN);
    }

    take_back(&webview(&app, "main"), &taken).expect("takes back");
    close_tab(app.handle(), &closed).expect("closes");
    arrive(&app, &taken, "https://acme.test/calendar");

    let registry = app.state::<BrowserRegistry>();
    assert_eq!(registry.lend_of(&taken), None);
    assert_eq!(registry.lend_of(&closed), None);
    let reasons: Vec<_> = heard
        .lock()
        .expect("sink")
        .iter()
        .filter_map(|event| event["endReason"].as_str().map(str::to_string))
        .collect();
    assert_eq!(reasons, ["taken", "closed"]);
}
