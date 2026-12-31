use std::sync::{Arc, Mutex};

use tauri::test::MockRuntime;
use tauri::{App, Listener, Manager};

use super::{
    app_with_windows, local_plan, northwind, open, open_local, url, webview, window, PANE,
};
use super::{forget_window, BrowserRegistry};
use crate::browser::commands::close_session;
use crate::browser::guard::label_of;
use crate::browser::host::{close_tab, open_tab, OpenTab};
use crate::browser::lend::{
    announce_read, lend_tab, lends_of, take_back, LendParams, LendWhat, TAB_LEND_EVENT,
};
use crate::browser::lifecycle::{hide_tab, show_tab, sweep, SLEEP_LIMIT_MS};
use crate::browser::load::{report_load, LoadPhase};
use crate::browser::reason::{
    BROWSER_CALLER, LEND_UNAVAILABLE, NOT_WEB_ADDRESS, OTHER_SESSION, OTHER_WINDOW, TAB_CLOSED,
    TAB_GONE, TAB_NOT_LIVE,
};
use crate::browser::registry::ReadNote;
use crate::util::MessageError;

const SESSION: &str = "harborline";
const ORIGIN: &str = "http://localhost:5173";

fn hear_lends(app: &App<MockRuntime>, label: &str) -> Arc<Mutex<Vec<serde_json::Value>>> {
    let heard = Arc::new(Mutex::new(vec![]));
    let sink = Arc::clone(&heard);
    app.get_webview_window(label)
        .expect("window that holds the tab")
        .listen(TAB_LEND_EVENT, move |event| {
            sink.lock()
                .expect("sink")
                .push(serde_json::from_str(event.payload()).expect("payload is json"));
        });
    heard
}

fn lend_as(
    app: &App<MockRuntime>,
    caller: &str,
    tab_id: &str,
    session_id: &str,
) -> Result<crate::browser::lend::TabLend, MessageError> {
    lend_tab(
        &webview(app, caller),
        LendParams {
            tab_id,
            session_id,
            site: None,
            start: None,
            is_covered: false,
            is_serving: true,
        },
    )
}

fn lend(app: &App<MockRuntime>, tab_id: &str) -> crate::browser::lend::TabLend {
    lend_as(app, "main", tab_id, SESSION).expect("lends")
}

fn registry(app: &App<MockRuntime>) -> tauri::State<'_, BrowserRegistry> {
    app.state::<BrowserRegistry>()
}

fn refusal(result: Result<crate::browser::lend::TabLend, MessageError>) -> String {
    match result {
        Err(MessageError::Refused(code)) | Err(MessageError::Failed(code)) => code,
        Ok(lend) => panic!("lent: {lend:?}"),
    }
}

fn states(heard: &Arc<Mutex<Vec<serde_json::Value>>>) -> Vec<(String, Option<String>)> {
    heard
        .lock()
        .expect("sink")
        .iter()
        .map(|event| {
            (
                event["state"].as_str().expect("state").to_string(),
                event["endReason"].as_str().map(str::to_string),
            )
        })
        .collect()
}

fn ended(reason: &str) -> (String, Option<String>) {
    ("ended".to_string(), Some(reason.to_string()))
}

#[test]
fn lends_a_live_tab_of_the_session_and_tells_its_window() {
    let app = app_with_windows(&["main", "win-2"]);
    let heard = hear_lends(&app, "main");
    let other = hear_lends(&app, "win-2");
    let id = open(&app, "main", SESSION);

    let lent = lend(&app, &id);

    assert_eq!(lent.tab_id, id);
    assert_eq!(lent.session_id, SESSION);
    assert_eq!(lent.origin, ORIGIN);
    assert_eq!(lent.last_read, None);
    assert_eq!(registry(&app).lend_of(&id), Some(lent));
    assert_eq!(states(&heard), vec![("lent".to_string(), None)]);
    assert!(other.lock().expect("sink").is_empty());
}

#[test]
fn tells_the_window_the_origin_and_no_page_content() {
    let app = app_with_windows(&["main"]);
    let heard = hear_lends(&app, "main");
    let id = open(&app, "main", SESSION);
    lend(&app, &id);

    let event = heard.lock().expect("sink")[0].clone();

    let mut keys: Vec<&str> = event
        .as_object()
        .expect("object")
        .keys()
        .map(String::as_str)
        .collect();
    keys.sort_unstable();
    assert_eq!(
        keys,
        vec![
            "ask",
            "askEnd",
            "canAct",
            "endReason",
            "generation",
            "isActSupported",
            "isAtSignIn",
            "isAway",
            "isCovered",
            "isInsecure",
            "isReady",
            "lastAct",
            "lastRead",
            "now",
            "origin",
            "place",
            "sessionId",
            "state",
            "tabId"
        ]
    );
    assert_eq!(event["origin"], ORIGIN);
}

#[test]
fn lending_a_lent_tab_again_returns_the_same_lend_and_says_nothing_more() {
    let app = app_with_windows(&["main"]);
    let heard = hear_lends(&app, "main");
    let id = open(&app, "main", SESSION);
    let first = lend(&app, &id);

    let second = lend(&app, &id);

    assert_eq!(first, second);
    assert_eq!(heard.lock().expect("sink").len(), 1);
}

#[test]
fn refuses_a_tab_of_another_session() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", "cascadia");

    assert_eq!(refusal(lend_as(&app, "main", &id, SESSION)), OTHER_SESSION);
    assert_eq!(registry(&app).lend_of(&id), None);
}

#[test]
fn refuses_an_empty_session() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);

    assert_eq!(refusal(lend_as(&app, "main", &id, "")), OTHER_SESSION);
}

#[test]
fn refuses_a_tab_of_another_window() {
    let app = app_with_windows(&["main", "win-2"]);
    let id = open(&app, "win-2", SESSION);

    assert_eq!(refusal(lend_as(&app, "main", &id, SESSION)), OTHER_WINDOW);
    assert_eq!(registry(&app).lend_of(&id), None);
}

#[test]
fn refuses_a_browser_page_that_asks_to_lend_a_tab() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    let page = app.get_webview(&label_of(&id)).expect("child webview");

    let refused = lend_tab(
        &page,
        LendParams {
            tab_id: &id,
            session_id: SESSION,
            site: None,
            start: None,
            is_covered: false,
            is_serving: true,
        },
    );

    assert_eq!(refusal(refused), BROWSER_CALLER);
    assert_eq!(registry(&app).lend_of(&id), None);
}

#[test]
fn refuses_a_tab_that_is_gone_or_closed() {
    let app = app_with_windows(&["main"]);
    assert_eq!(refusal(lend_as(&app, "main", "gone", SESSION)), TAB_GONE);
    let id = open(&app, "main", SESSION);
    hide_tab(app.handle(), &id, 100).expect("hides");
    sweep(app.handle(), 100 + SLEEP_LIMIT_MS);

    assert_eq!(refusal(lend_as(&app, "main", &id, SESSION)), TAB_CLOSED);
}

#[test]
fn refuses_a_tab_that_is_not_live() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    hide_tab(app.handle(), &id, 100).expect("hides");

    assert_eq!(refusal(lend_as(&app, "main", &id, SESSION)), TAB_NOT_LIVE);
    assert_eq!(registry(&app).lend_of(&id), None);
}

#[test]
fn refuses_a_local_file_tab() {
    let app = app_with_windows(&["main"]);
    let (root, file) = local_plan();
    let id = open_local(&app, &file);

    assert_eq!(
        refusal(lend_as(&app, "main", &id, SESSION)),
        NOT_WEB_ADDRESS
    );
    assert_eq!(registry(&app).lend_of(&id), None);
    let _ = std::fs::remove_dir_all(root);
}

#[test]
fn refuses_a_blank_tab() {
    let app = app_with_windows(&["main"]);
    let blank = open_tab(
        &window(&app, "main"),
        OpenTab::at(SESSION, northwind(), url("about:blank"), PANE, true),
    )
    .expect("blank tab opens");

    assert_eq!(
        refusal(lend_as(&app, "main", &blank.id, SESSION)),
        NOT_WEB_ADDRESS
    );
}

#[test]
fn refuses_to_lend_when_the_bridge_is_not_serving() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);

    let refused = lend_tab(
        &webview(&app, "main"),
        LendParams {
            tab_id: &id,
            session_id: SESSION,
            site: None,
            start: None,
            is_covered: false,
            is_serving: false,
        },
    );

    assert_eq!(refusal(refused), LEND_UNAVAILABLE);
    assert_eq!(registry(&app).lend_of(&id), None);
}

#[test]
fn refuses_a_tab_whose_page_moved_between_the_read_and_the_lend() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    let registry = registry(&app);
    let navigation = registry.navigation_of(&id).expect("navigation");
    registry.mark_navigated(&id);

    let begun = registry.begin_lend(crate::browser::registry::LendRequest {
        tab_id: &id,
        session_id: SESSION,
        origin: ORIGIN,
        navigation,
        now_ms: 1,
    });

    assert_eq!(begun, Err(crate::browser::registry::LendRefusal::Moved));
    assert_eq!(registry.lend_of(&id), None);
}

#[test]
fn lists_the_lends_of_a_session_in_the_window_that_asks_only() {
    let app = app_with_windows(&["main", "win-2"]);
    let first = open(&app, "main", SESSION);
    let second = open(&app, "main", SESSION);
    let elsewhere = open(&app, "win-2", SESSION);
    let _unlent = open(&app, "main", SESSION);
    let _other_session = open(&app, "main", "cascadia");
    lend(&app, &second);
    lend(&app, &first);
    lend_as(&app, "win-2", &elsewhere, SESSION).expect("lends");

    let main = lends_of(&webview(&app, "main"), SESSION).expect("lists");
    let win_2 = lends_of(&webview(&app, "win-2"), SESSION).expect("lists");

    assert_eq!(
        main.iter()
            .map(|lend| lend.tab_id.as_str())
            .collect::<Vec<_>>(),
        vec![first.as_str(), second.as_str()]
    );
    assert_eq!(win_2.len(), 1);
    assert!(lends_of(&webview(&app, "main"), "cascadia")
        .expect("lists")
        .is_empty());
    assert!(lends_of(&webview(&app, "main"), "")
        .expect("lists")
        .is_empty());
}

#[test]
fn refuses_to_list_lends_for_a_browser_page() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    let page = app.get_webview(&label_of(&id)).expect("child webview");

    assert!(matches!(
        lends_of(&page, SESSION),
        Err(MessageError::Refused(code)) if code == BROWSER_CALLER
    ));
}

#[test]
fn takes_a_tab_back_and_tells_the_window() {
    let app = app_with_windows(&["main"]);
    let heard = hear_lends(&app, "main");
    let id = open(&app, "main", SESSION);
    lend(&app, &id);

    take_back(&webview(&app, "main"), &id).expect("takes back");

    assert_eq!(registry(&app).lend_of(&id), None);
    assert_eq!(
        states(&heard),
        vec![("lent".to_string(), None), ended("taken")]
    );
}

#[test]
fn taking_back_twice_or_a_tab_that_is_gone_is_not_an_error() {
    let app = app_with_windows(&["main"]);
    let heard = hear_lends(&app, "main");
    let id = open(&app, "main", SESSION);
    lend(&app, &id);
    take_back(&webview(&app, "main"), &id).expect("takes back");

    take_back(&webview(&app, "main"), &id).expect("again");
    take_back(&webview(&app, "main"), "gone").expect("gone");

    assert_eq!(heard.lock().expect("sink").len(), 2);
}

#[test]
fn refuses_to_take_back_a_tab_of_another_window_or_from_a_browser_page() {
    let app = app_with_windows(&["main", "win-2"]);
    let id = open(&app, "win-2", SESSION);
    lend_as(&app, "win-2", &id, SESSION).expect("lends");
    let page = app.get_webview(&label_of(&id)).expect("child webview");

    assert!(matches!(
        take_back(&webview(&app, "main"), &id),
        Err(MessageError::Refused(code)) if code == OTHER_WINDOW
    ));
    assert!(matches!(
        take_back(&page, &id),
        Err(MessageError::Refused(code)) if code == BROWSER_CALLER
    ));
    assert!(registry(&app).lend_of(&id).is_some());
}

#[test]
fn ends_the_lend_when_the_tab_closes() {
    let app = app_with_windows(&["main"]);
    let heard = hear_lends(&app, "main");
    let id = open(&app, "main", SESSION);
    lend(&app, &id);

    close_tab(app.handle(), &id).expect("closes");

    assert_eq!(states(&heard)[1..], [ended("closed")]);
    assert!(registry(&app).lends_of_session(SESSION).is_empty());
}

#[test]
fn ends_the_lend_when_the_sweep_closes_the_tab_and_a_restored_tab_is_not_lent() {
    let app = app_with_windows(&["main"]);
    let heard = hear_lends(&app, "main");
    let id = open(&app, "main", SESSION);
    lend(&app, &id);
    hide_tab(app.handle(), &id, 100).expect("hides");
    assert!(
        registry(&app).lend_of(&id).is_some(),
        "asleep keeps the lend"
    );

    sweep(app.handle(), 100 + SLEEP_LIMIT_MS);

    assert_eq!(states(&heard)[1..], [ended("closed")]);
    show_tab(&window(&app, "main"), &id, 900_000).expect("shows");
    assert_eq!(registry(&app).lend_of(&id), None);
    assert_eq!(states(&heard).len(), 2);
}

#[test]
fn ends_every_lend_of_a_session_that_closes_and_no_other() {
    let app = app_with_windows(&["main", "win-2"]);
    let heard = hear_lends(&app, "main");
    let first = open(&app, "main", SESSION);
    let elsewhere = open(&app, "win-2", SESSION);
    let kept = open(&app, "main", "cascadia");
    lend(&app, &first);
    lend_as(&app, "win-2", &elsewhere, SESSION).expect("lends");
    lend_as(&app, "main", &kept, "cascadia").expect("lends");

    close_session(&webview(&app, "main"), SESSION).expect("closes");

    assert_eq!(states(&heard)[2..], [ended("session")]);
    assert!(registry(&app).lend_of(&first).is_none());
    assert!(registry(&app).lend_of(&elsewhere).is_none());
    assert!(registry(&app).lend_of(&kept).is_some());
}

#[test]
fn ends_the_lends_of_a_window_that_closes() {
    let app = app_with_windows(&["main", "win-2"]);
    let heard = hear_lends(&app, "win-2");
    let id = open(&app, "win-2", SESSION);
    let kept = open(&app, "main", SESSION);
    lend_as(&app, "win-2", &id, SESSION).expect("lends");
    lend(&app, &kept);

    forget_window(app.handle(), "win-2");

    assert_eq!(states(&heard)[1..], [ended("window")]);
    assert!(registry(&app).lend_of(&id).is_none());
    assert!(registry(&app).lend_of(&kept).is_some());
}

#[test]
fn sleeps_while_the_tab_is_on_another_site_and_wakes_when_it_is_back() {
    let app = app_with_windows(&["main"]);
    let heard = hear_lends(&app, "main");
    let id = open(&app, "main", SESSION);
    let lent = lend(&app, &id);

    report_load(
        app.handle(),
        &id,
        LoadPhase::Started,
        "https://northwind.test/",
    );
    report_load(
        app.handle(),
        &id,
        LoadPhase::Finished,
        "https://northwind.test/",
    );
    let away = registry(&app).lend_of(&id).expect("still lent");
    assert_eq!(away.generation, lent.generation);
    assert_eq!(heard.lock().expect("sink")[1]["isAway"], true);
    report_load(
        app.handle(),
        &id,
        LoadPhase::Started,
        "http://localhost:5173/back",
    );
    report_load(
        app.handle(),
        &id,
        LoadPhase::Finished,
        "http://localhost:5173/back",
    );

    assert_eq!(registry(&app).lend_of(&id), Some(lent));
    let events = heard.lock().expect("sink");
    assert_eq!(events.len(), 3);
    assert_eq!(events[2]["isAway"], false);
    assert!(events.iter().all(|event| event["state"] == "lent"));
}

#[test]
fn keeps_the_lend_through_loads_of_the_same_origin() {
    let app = app_with_windows(&["main"]);
    let heard = hear_lends(&app, "main");
    let id = open(&app, "main", SESSION);
    let lent = lend(&app, &id);

    for address in [
        "http://localhost:5173/cart",
        "http://localhost:5173/cart?step=2#top",
    ] {
        report_load(app.handle(), &id, LoadPhase::Started, address);
        report_load(app.handle(), &id, LoadPhase::Finished, address);
    }

    assert_eq!(registry(&app).lend_of(&id), Some(lent));
    assert_eq!(heard.lock().expect("sink").len(), 1);
}

#[test]
fn sleeps_on_another_port_scheme_a_blank_page_or_a_file() {
    for address in [
        "http://localhost:5174/",
        "https://localhost:5173/",
        "http://localhost/",
        "about:blank",
        "file:///work/harborline/plan.html",
        "not an address",
    ] {
        let app = app_with_windows(&["main"]);
        let id = open(&app, "main", SESSION);
        lend(&app, &id);

        report_load(app.handle(), &id, LoadPhase::Started, address);

        let away = registry(&app).lend_of(&id).expect("still lent");
        let wire = serde_json::to_value(&away).expect("encodes");
        assert_eq!(wire["isAway"], true, "{address}");
        assert_eq!(wire["isReady"], false, "{address}");
    }
}

#[test]
fn a_lend_does_not_survive_a_new_registry() {
    let app = app_with_windows(&["main"]);
    let id = open(&app, "main", SESSION);
    lend(&app, &id);

    let after_restart = BrowserRegistry::default();

    assert!(after_restart.lends_of_session(SESSION).is_empty());
    assert_eq!(after_restart.lend_of(&id), None);
}

#[test]
fn tells_the_window_the_last_read_without_its_content() {
    let app = app_with_windows(&["main"]);
    let heard = hear_lends(&app, "main");
    let id = open(&app, "main", SESSION);
    lend(&app, &id);

    announce_read(
        app.handle(),
        registry(&app).note_lend_read(ReadNote {
            tab_id: &id,
            session_id: SESSION,
            what: LendWhat::Page,
            role: "scout",
            generation: registry(&app).lend_of(&id).expect("lent").generation,
            now_ms: 4_000,
        }),
    );

    let events = heard.lock().expect("sink");
    assert_eq!(events.len(), 2);
    assert_eq!(events[1]["state"], "lent");
    assert_eq!(
        events[1]["lastRead"],
        serde_json::json!({ "at": 4000, "what": "page", "role": "scout" })
    );
}
