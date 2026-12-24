use super::super::ready::{look, Followed, Next};
use super::{control, Rig, Rival, ORIGIN};
use crate::browser::lend::EndReason;
use crate::browser::registry::{Arrival, BrowserRegistry, SiteLend};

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

fn look_at(rig: &Rig) -> Next {
    let target = followed(rig);
    rig.run(|env| look(env, &target))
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

#[test]
fn an_away_tab_is_not_even_asked() {
    let rig = Rig::new(true, control("Open"));
    arrive(&rig.registry, AWAY_URL);
    assert_eq!(look_at(&rig), Next::Again);
    assert!(rig.page.ops().is_empty());
    assert!(!is_ready(&rig));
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
    assert_eq!(rig.run_on(&page, |env| look(env, &target)), Next::Again);
    assert!(!is_ready(&rig));
}

#[test]
fn a_look_for_an_old_generation_never_marks_the_new_lend() {
    let rig = Rig::new(true, control("Open"));
    let old = followed(&rig);
    let relend = |registry: &BrowserRegistry| {
        registry.end_lend("t1", EndReason::Taken);
        registry
            .begin_site_lend(SiteLend {
                tab_id: "t1",
                session_id: "s1",
                site: ORIGIN,
                can_act: true,
                now_ms: 9,
            })
            .expect("lends");
    };
    let page = Rival {
        fake: &rig.page,
        registry: &rig.registry,
        op: "page",
        meanwhile: &relend,
    };
    assert_eq!(rig.run_on(&page, |env| look(env, &old)), Next::Stop);
    assert!(!is_ready(&rig));
    assert_ne!(followed(&rig), old);
}

#[test]
fn a_look_stops_when_the_lend_is_taken_back() {
    let rig = Rig::new(true, control("Open"));
    let target = followed(&rig);
    rig.registry.end_lend("t1", EndReason::Taken);
    assert_eq!(rig.run(|env| look(env, &target)), Next::Stop);
    assert!(rig.page.ops().is_empty());
}
