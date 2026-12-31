use super::super::ready::{look, Followed, Next, Seen};
use super::{control, Rig, Rival, ORIGIN};
use crate::browser::lend::EndReason;
use crate::browser::registry::{Arrival, BrowserRegistry, SiteLend};
use crate::browser::site_answers::StartAs;

const AWAY_URL: &str = "https://login.acme.test/authorize";

fn arrive(registry: &BrowserRegistry, url: &str) {
    registry.mark_navigated("t1");
    registry.note_arrival(Arrival { tab_id: "t1", url });
}

fn followed(rig: &Rig) -> Followed {
    Followed {
        tab_id: "t1".into(),
        generation: rig.lend().expect("lent").generation,
    }
}

fn look_once(rig: &Rig, last: &mut Option<Seen>) -> Next {
    let target = followed(rig);
    rig.run(|env| look(env, &target, last))
}

fn look_at(rig: &Rig) -> Next {
    let mut last = None;
    look_once(rig, &mut last);
    look_once(rig, &mut last)
}

fn place_of(rig: &Rig) -> Option<String> {
    rig.lend().expect("lent").act.place
}

fn is_insecure(rig: &Rig) -> bool {
    rig.lend().expect("lent").act.is_insecure
}

fn is_ready(rig: &Rig) -> bool {
    rig.lend().expect("lent").act.is_ready
}

#[test]
fn a_lend_is_ready_only_when_the_load_ended() {
    let rig = Rig::new(true, control("Open"));
    *rig.page.is_loading.borrow_mut() = true;
    assert_eq!(look_at(&rig), Next::Again);
    assert!(!is_ready(&rig));
    assert!(rig.page.ops().is_empty());

    *rig.page.is_loading.borrow_mut() = false;
    assert_eq!(look_at(&rig), Next::Stop);
    assert!(is_ready(&rig));
    assert_eq!(*rig.events.changed.borrow(), 1);
}

#[test]
fn one_look_is_not_enough_and_two_equal_looks_are() {
    let rig = Rig::new(true, control("Open"));
    let mut last = None;
    assert_eq!(look_once(&rig, &mut last), Next::Again);
    assert!(!is_ready(&rig));
    assert_eq!(look_once(&rig, &mut last), Next::Stop);
    assert!(is_ready(&rig));
}

#[test]
fn a_page_that_changes_between_two_looks_starts_the_count_again() {
    let mut rig = Rig::new(true, control("Open"));
    let mut last = None;
    look_once(&rig, &mut last);
    rig.page.page_url = "https://acme.test/orders/7".into();
    assert_eq!(look_once(&rig, &mut last), Next::Again);
    assert!(!is_ready(&rig));

    *rig.page.is_loading.borrow_mut() = true;
    look_once(&rig, &mut last);
    *rig.page.is_loading.borrow_mut() = false;
    assert_eq!(look_once(&rig, &mut last), Next::Again);
    assert!(!is_ready(&rig));
    assert_eq!(look_once(&rig, &mut last), Next::Stop);
}

#[test]
fn a_page_that_changes_only_its_query_or_fragment_is_ready() {
    let mut rig = Rig::new(true, control("Open"));
    rig.page.page_url = "https://acme.test/orders?at=1#row-1".into();
    let mut last = None;
    look_once(&rig, &mut last);
    rig.page.page_url = "https://acme.test/orders?at=2#row-2".into();
    assert_eq!(look_once(&rig, &mut last), Next::Stop);
    assert!(is_ready(&rig));
}

#[test]
fn a_page_with_a_password_field_is_never_ready() {
    let mut rig = Rig::new(true, control("Open"));
    rig.page.has_password = true;
    assert_eq!(look_at(&rig), Next::Again);
    assert!(!is_ready(&rig));
    assert!(rig.lend().expect("lent").act.is_at_sign_in);

    rig.page.has_password = false;
    assert_eq!(look_at(&rig), Next::Stop);
    assert!(is_ready(&rig));
    assert!(!rig.lend().expect("lent").act.is_at_sign_in);
}

#[test]
fn a_live_address_or_a_page_on_another_site_is_never_ready() {
    let rig = Rig::new(true, control("Open"));
    *rig.page.live.borrow_mut() = AWAY_URL.into();
    assert_eq!(look_at(&rig), Next::Again);
    assert!(rig.page.ops().is_empty());

    let mut late = Rig::new(true, control("Open"));
    late.page.page_url = AWAY_URL.into();
    assert_eq!(look_at(&late), Next::Again);
    assert!(!is_ready(&late));
}

fn open_at(url: &str) -> Rig {
    let mut rig = Rig::new(true, control("Open"));
    rig.page.page_url = url.into();
    *rig.page.live.borrow_mut() = url.into();
    arrive(&rig.registry, url);
    rig
}

#[test]
fn a_tab_that_opened_another_site_says_which_after_two_looks_and_is_never_ready() {
    let rig = open_at("https://www.acme.test/orders");
    let mut last = None;
    look_once(&rig, &mut last);
    assert_eq!(place_of(&rig), None);
    assert_eq!(look_once(&rig, &mut last), Next::Again);
    assert_eq!(place_of(&rig).as_deref(), Some("https://www.acme.test"));
    assert!(!is_ready(&rig));
    assert!(!rig.lend().expect("lent").act.is_at_sign_in);

    look_once(&rig, &mut last);
    assert_eq!(*rig.events.changed.borrow(), 1);
}

#[test]
fn a_site_that_is_not_secure_is_never_a_place_to_use() {
    let rig = open_at("http://www.acme.test/orders");
    let mut last = None;
    look_once(&rig, &mut last);
    assert!(!is_insecure(&rig));
    assert_eq!(look_once(&rig, &mut last), Next::Again);
    assert_eq!(place_of(&rig), None);
    assert!(is_insecure(&rig));
    assert!(!is_ready(&rig));

    arrive(&rig.registry, "https://acme.test/orders");
    assert!(!is_insecure(&rig));
}

#[test]
fn a_site_on_this_computer_is_a_place_to_use_without_https() {
    let rig = open_at("http://localhost:5173/orders");
    look_at(&rig);
    assert_eq!(place_of(&rig).as_deref(), Some("http://localhost:5173"));
    assert!(!is_insecure(&rig));
}

#[test]
fn a_second_step_with_no_password_field_is_still_a_sign_in() {
    let mut rig = Rig::new(true, control("Open"));
    rig.page.page_url = "https://acme.test/session/two-factor".into();
    assert_eq!(look_at(&rig), Next::Again);
    assert!(!is_ready(&rig));
    assert!(rig.lend().expect("lent").act.is_at_sign_in);
}

#[test]
fn a_sign_in_page_on_another_site_is_a_sign_in_and_never_a_place_to_use() {
    let listed = open_at("https://acme.okta.com/login");
    look_at(&listed);
    assert!(listed.lend().expect("lent").act.is_at_sign_in);
    assert_eq!(place_of(&listed), None);

    let mut with_password = open_at("https://www.acme.test/enter");
    with_password.page.has_password = true;
    let mut last = None;
    look_once(&with_password, &mut last);
    assert!(with_password.lend().expect("lent").act.is_at_sign_in);
    look_once(&with_password, &mut last);
    assert_eq!(place_of(&with_password), None);
}

#[test]
fn the_other_site_is_forgotten_when_the_tab_moves_on() {
    let rig = open_at("https://www.acme.test/orders");
    look_at(&rig);
    assert!(place_of(&rig).is_some());
    arrive(&rig.registry, "https://acme.test/orders");
    assert_eq!(place_of(&rig), None);
}

#[test]
fn a_new_document_is_not_ready_until_it_is_looked_at() {
    let rig = Rig::new(true, control("Open"));
    assert_eq!(look_at(&rig), Next::Stop);
    arrive(&rig.registry, "https://acme.test/orders/7");
    assert!(!is_ready(&rig));
    assert_eq!(look_at(&rig), Next::Stop);
    assert!(is_ready(&rig));
}

#[test]
fn a_page_that_moved_during_the_look_is_not_ready() {
    let rig = Rig::new(true, control("Open"));
    let page = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "page",
        meanwhile: &|registry| arrive(registry, "https://acme.test/orders/7"),
    };
    let target = followed(&rig);
    let mut last = None;
    rig.run(|env| look(env, &target, &mut last));
    assert_eq!(
        rig.run_on(&page, |env| look(env, &target, &mut last)),
        Next::Again
    );
    assert!(!is_ready(&rig));
}

#[test]
fn a_look_for_an_old_generation_never_marks_the_new_lend() {
    let rig = Rig::new(true, control("Open"));
    let old = followed(&rig);
    let relend = |registry: &BrowserRegistry| {
        registry.end_lend("t1", EndReason::Taken);
        registry
            .begin_site_lend(
                SiteLend {
                    tab_id: "t1",
                    session_id: "s1",
                    site: ORIGIN,
                    can_act: true,
                    now_ms: 9,
                },
                StartAs {
                    start: None,
                    is_covered: false,
                },
            )
            .expect("lends");
    };
    let page = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "page",
        meanwhile: &relend,
    };
    let mut last = None;
    rig.run(|env| look(env, &old, &mut last));
    assert_eq!(
        rig.run_on(&page, |env| look(env, &old, &mut last)),
        Next::Stop
    );
    assert!(!is_ready(&rig));
    assert_ne!(followed(&rig), old);
}

#[test]
fn a_look_stops_when_the_lend_is_taken_back() {
    let rig = Rig::new(true, control("Open"));
    let target = followed(&rig);
    rig.registry.end_lend("t1", EndReason::Taken);
    assert_eq!(rig.run(|env| look(env, &target, &mut None)), Next::Stop);
    assert!(rig.page.ops().is_empty());
}
