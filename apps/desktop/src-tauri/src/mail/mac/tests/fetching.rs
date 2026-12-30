use std::sync::{Arc, Mutex};
use std::time::Duration;

use tokio::time::Instant;

use crate::mail::account::Deps;
use crate::mail::error::MailError;
use crate::mail::list::list_with;
use crate::mail::mac::bridge::{fault_of, MacAccess, MacAsk, MacScript};
use crate::mail::mac::test_support::{deps_of, joined, mac_account, FakeMail, FakeWall};
use crate::mail::watch::{Notify, WatchPlan, WatchSet, WatchTimings};
use crate::mail::wire::{MailList, MailListRequest};

const MORNING: i64 = 1_766_600_000_000;
const LEASE: &str = "From: mara@harborline.example\nSubject: Sign the lease\n\nBy Friday?\n";

fn account(ask: &MacAsk) -> Result<String, MailError> {
    Ok(match ask.script {
        MacScript::Boxes => joined(ask, &[&["box", "INBOX"]]),
        MacScript::Newest => joined(ask, &[&["1"], &["11", "2026-12-26T09:00:00", "900"]]),
        MacScript::Mails => joined(ask, &[&["11", "source", LEASE]]),
        _ => String::new(),
    })
}

fn quick(_: &MacAsk) -> Duration {
    Duration::from_millis(50)
}

fn at_morning(mac: &Arc<FakeMail>) -> (Deps, FakeWall) {
    let wall = FakeWall::at(MORNING);
    let deps = Deps {
        wall: wall.wall(),
        ..deps_of(mac.clone())
    };
    (deps, wall)
}

fn quiet() -> MailListRequest {
    MailListRequest {
        accounts: vec![mac_account("robin@acme.example")],
        since: 1_750_000_000_000,
        can_open_mail: false,
        is_fresh: false,
        is_pressed: false,
    }
}

fn pressed() -> MailListRequest {
    MailListRequest {
        can_open_mail: true,
        is_fresh: true,
        is_pressed: true,
        ..quiet()
    }
}

async fn read(request: MailListRequest, deps: &Deps) -> MailList {
    list_with(request, deps).await
}

fn scripts(mac: &FakeMail) -> Vec<MacScript> {
    let asked = mac.asked.lock().unwrap();
    asked.iter().map(|(script, _)| *script).collect()
}

async fn until(is_done: impl Fn() -> bool) {
    for _ in 0..1_000 {
        if is_done() {
            return;
        }
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    panic!("it never came");
}

fn watching(deps: &Deps, notify: Notify) -> WatchSet {
    let set = WatchSet::default();
    set.replace(WatchPlan {
        window: "main".to_string(),
        is_restart: false,
        accounts: vec![mac_account("robin@acme.example")],
        deps: deps.clone(),
        timings: WatchTimings {
            after_fetch: [50, 100, 150].map(Duration::from_millis),
            ..WatchTimings::default()
        },
        notify,
    })
    .unwrap();
    set
}

#[tokio::test]
async fn a_press_makes_mail_fetch_that_account_before_the_list_is_read() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(account));
    let (deps, _) = at_morning(&mac);
    let list = read(pressed(), &deps).await;
    assert_eq!(list.items.len(), 1);
    assert_eq!(
        scripts(&mac)[..3],
        [MacScript::Fetch, MacScript::Boxes, MacScript::Newest]
    );
    assert_eq!(mac.asked.lock().unwrap()[0].1, ["AAAA-1"]);
}

#[tokio::test]
async fn only_a_press_makes_mail_fetch() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(account));
    let (deps, _) = at_morning(&mac);
    for (can_open_mail, is_fresh) in [(false, false), (false, true), (true, false), (true, true)] {
        let request = MailListRequest {
            can_open_mail,
            is_fresh,
            ..quiet()
        };
        read(request, &deps).await;
    }
    assert_eq!(mac.count(MacScript::Fetch), 0);
}

#[tokio::test]
async fn many_presses_make_mail_fetch_once_a_minute() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(account));
    let (deps, wall) = at_morning(&mac);
    for _ in 0..3 {
        read(pressed(), &deps).await;
        wall.pass(Duration::from_secs(19));
    }
    assert_eq!(mac.count(MacScript::Fetch), 1);
    assert_eq!(mac.count(MacScript::Newest), 3);
    wall.pass(Duration::from_secs(3));
    read(pressed(), &deps).await;
    assert_eq!(mac.count(MacScript::Fetch), 2);
}

#[tokio::test]
async fn a_mail_that_refuses_to_fetch_is_read_all_the_same() {
    for number in [-1728, -10000, -2741] {
        let mac = FakeMail::new(
            MacAccess::Ready,
            Box::new(move |ask| match ask.script {
                MacScript::Fetch => Err(fault_of(ask.script, number)),
                _ => account(ask),
            }),
        );
        let (deps, _) = at_morning(&mac);
        let list = read(pressed(), &deps).await;
        assert_eq!((list.items.len(), list.failed_accounts.len()), (1, 0));
        assert!(!list.is_busy && !list.is_partial);
        read(pressed(), &deps).await;
        assert_eq!(mac.count(MacScript::Fetch), 1);
    }
}

#[tokio::test]
async fn a_fetch_that_never_answers_says_busy_and_fails_nothing() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| match ask.script {
            MacScript::Fetch => Err(fault_of(ask.script, -1712)),
            _ => account(ask),
        }),
    );
    *mac.cost.lock().unwrap() = Some(quick);
    let (deps, _) = at_morning(&mac);
    let list = read(pressed(), &deps).await;
    assert!(list.is_busy && list.failed_accounts.is_empty());
    assert_eq!(scripts(&mac), [MacScript::Fetch]);
    mac.pass(Duration::from_secs(30));
    let list = read(quiet(), &deps).await;
    assert_eq!((list.items.len(), list.is_busy), (1, false));
    assert_eq!(mac.count(MacScript::Fetch), 1);
}

#[tokio::test]
async fn a_press_that_opens_mail_leaves_the_fetch_to_mail() {
    let mac = FakeMail::new(MacAccess::Closed, Box::new(account));
    let (deps, _) = at_morning(&mac);
    read(pressed(), &deps).await;
    assert_eq!(*mac.wakes.lock().unwrap(), 1);
    assert_eq!(mac.count(MacScript::Fetch), 0);
}

#[tokio::test]
async fn a_press_during_another_read_still_makes_mail_fetch() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(account));
    let (deps, _) = at_morning(&mac);
    let fresh = MailListRequest {
        is_pressed: false,
        ..pressed()
    };
    tokio::join!(read(fresh, &deps), read(pressed(), &deps));
    assert_eq!(mac.count(MacScript::Fetch), 1);
}

#[test]
fn after_a_fetch_the_watcher_looks_three_times_and_then_rests_as_before() {
    let timings = WatchTimings::default();
    let seconds = |count: u64| Duration::from_secs(count);
    let start = Instant::now();
    assert_eq!(timings.next_look(start, None), start + seconds(60));
    let mut looked = start;
    let mut looks = Vec::new();
    for _ in 0..5 {
        looked = timings.next_look(looked, Some(start));
        looks.push((looked - start).as_secs());
    }
    assert_eq!(looks, [5, 15, 30, 90, 150]);
    let late = start + seconds(58);
    assert_eq!(timings.next_look(start, Some(late)), start + seconds(60));
    let after = start + seconds(60);
    assert_eq!(timings.next_look(after, Some(late)), late + seconds(5));
}

#[tokio::test]
async fn a_mail_that_lands_after_the_press_is_heard_within_seconds() {
    let total = Arc::new(Mutex::new("1"));
    let now = total.clone();
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(move |ask| match ask.script {
            MacScript::Newest if ask.args[3] == "0" => Ok((*now.lock().unwrap()).to_string()),
            _ => account(ask),
        }),
    );
    let (deps, _) = at_morning(&mac);
    let heard = Arc::new(Mutex::new(0usize));
    let told = heard.clone();
    let _set = watching(&deps, Arc::new(move |_: &str| *told.lock().unwrap() += 1));
    until(|| mac.count(MacScript::Newest) == 1).await;
    read(pressed(), &deps).await;
    *total.lock().unwrap() = "2";
    until(|| *heard.lock().unwrap() == 1).await;
}
