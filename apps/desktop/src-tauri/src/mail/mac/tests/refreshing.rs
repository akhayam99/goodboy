use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use crate::mail::account::Deps;
use crate::mail::error::MailError;
use crate::mail::list::list_with;
use crate::mail::mac::bridge::{fault_of, MacAccess, MacAsk, MacScript};
use crate::mail::mac::test_support::{deps_of, joined, mac_account, FakeMail, FakeWall};
use crate::mail::watch::{Notify, WatchPlan, WatchSet, WatchTimings};
use crate::mail::wire::{MailList, MailListRequest};

const MORNING: i64 = 1_766_600_000_000;
const NIGHT: Duration = Duration::from_secs(8 * 60 * 60);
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

async fn until(is_done: impl Fn() -> bool) {
    for _ in 0..1_000 {
        if is_done() {
            return;
        }
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    panic!("it never came");
}

async fn read(request: MailListRequest, deps: &Deps) -> MailList {
    list_with(request, deps).await
}

#[tokio::test]
async fn a_list_kept_over_a_sleep_is_asked_again() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(account));
    let (deps, wall) = at_morning(&mac);
    read(quiet(), &deps).await;
    read(quiet(), &deps).await;
    assert_eq!(mac.count(MacScript::Newest), 1);
    wall.pass(NIGHT);
    read(quiet(), &deps).await;
    assert_eq!(mac.count(MacScript::Newest), 2);
}

#[tokio::test]
async fn a_clock_set_back_does_not_ask_mail_at_every_read() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(account));
    let (deps, _) = at_morning(&mac);
    read(quiet(), &deps).await;
    let earlier = Deps {
        wall: FakeWall::at(MORNING - 60_000).wall(),
        ..deps
    };
    read(quiet(), &earlier).await;
    assert_eq!(mac.count(MacScript::Newest), 1);
}

#[tokio::test]
async fn a_refresh_skips_the_kept_list() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(account));
    let (deps, _) = at_morning(&mac);
    read(quiet(), &deps).await;
    let fresh = MailListRequest {
        is_fresh: true,
        ..quiet()
    };
    read(fresh, &deps).await;
    assert_eq!(mac.count(MacScript::Newest), 2);
}

#[tokio::test]
async fn a_refresh_during_a_rest_asks_mail_nothing_and_says_how_long() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| match ask.script {
            MacScript::Newest => Err(fault_of(ask.script, -1712)),
            _ => account(ask),
        }),
    );
    *mac.cost.lock().unwrap() = Some(quick);
    let (deps, _) = at_morning(&mac);
    assert!(read(quiet(), &deps).await.is_busy);
    let asked = mac.asked.lock().unwrap().len();
    for _ in 0..3 {
        let pressed = MailListRequest {
            can_open_mail: true,
            is_fresh: true,
            ..quiet()
        };
        let list = read(pressed, &deps).await;
        assert!(list.is_busy && list.failed_accounts.is_empty());
        assert_eq!(list.wait_ms, 30_000);
    }
    assert_eq!(mac.asked.lock().unwrap().len(), asked);
}

#[tokio::test]
async fn a_list_says_when_mail_was_really_asked() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(account));
    let (deps, wall) = at_morning(&mac);
    assert_eq!(read(quiet(), &deps).await.listed_at, Some(MORNING));
    wall.pass(Duration::from_secs(60));
    assert_eq!(read(quiet(), &deps).await.listed_at, Some(MORNING));
    wall.pass(Duration::from_secs(60));
    let list = read(quiet(), &deps).await;
    assert_eq!(list.listed_at, Some(MORNING + 120_000));
    *mac.access.lock().unwrap() = MacAccess::Closed;
    assert_eq!(read(quiet(), &deps).await.listed_at, None);
}

#[tokio::test]
async fn mail_that_was_closed_and_opens_again_is_news() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(account));
    let heard = Arc::new(Mutex::new(0usize));
    let told = heard.clone();
    let notify: Notify = Arc::new(move |_: &str| *told.lock().unwrap() += 1);
    let set = WatchSet::default();
    set.replace(WatchPlan {
        window: "main".to_string(),
        is_restart: false,
        accounts: vec![mac_account("robin@acme.example")],
        deps: deps_of(mac.clone()),
        timings: WatchTimings {
            noop: Duration::from_millis(20),
            backoff_first: Duration::from_millis(20),
            throttle: Duration::from_millis(1),
            ..WatchTimings::default()
        },
        notify,
    })
    .unwrap();
    until(|| mac.count(MacScript::Newest) >= 2).await;
    *mac.access.lock().unwrap() = MacAccess::Closed;
    let looks = mac.looks.load(Ordering::SeqCst);
    until(|| mac.looks.load(Ordering::SeqCst) >= looks + 5).await;
    assert_eq!(*heard.lock().unwrap(), 0);
    *mac.access.lock().unwrap() = MacAccess::Ready;
    until(|| *heard.lock().unwrap() == 1).await;
    let asked = mac.count(MacScript::Newest);
    until(|| mac.count(MacScript::Newest) >= asked + 3).await;
    assert_eq!(*heard.lock().unwrap(), 1);
}
