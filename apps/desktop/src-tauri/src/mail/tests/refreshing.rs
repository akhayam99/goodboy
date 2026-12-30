use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::time::Duration;

use super::fake_server::*;
use crate::mail::account::Deps;
use crate::mail::list::list_with;
use crate::mail::mac::test_support::FakeWall;
use crate::mail::vault::test_support::FakeVault;
use crate::mail::watch::{WatchPlan, WatchSet, WatchTimings};
use crate::mail::wire::{MailAccount, MailList, MailListRequest};

const MORNING: i64 = 1_766_600_000_000;

fn count_of(server: &FakeServer, wanted: &str) -> usize {
    server
        .commands()
        .iter()
        .filter(|command| command.as_str() == wanted)
        .count()
}

fn logins(server: &FakeServer) -> usize {
    count_of(server, "LOGIN ? ?")
}

fn quiet(account: &MailAccount) -> MailListRequest {
    MailListRequest {
        accounts: vec![account.clone()],
        since: 0,
        can_open_mail: false,
        is_fresh: false,
        is_pressed: false,
    }
}

async fn read(request: MailListRequest, deps: &Deps) -> MailList {
    list_with(request, deps).await
}

fn plan(window: &str, accounts: Vec<MailAccount>, deps: &Deps) -> WatchPlan {
    WatchPlan {
        window: window.to_string(),
        is_restart: false,
        accounts,
        deps: deps.clone(),
        timings: WatchTimings {
            backoff_first: Duration::from_millis(20),
            throttle: Duration::from_millis(1),
            ..WatchTimings::default()
        },
        notify: Arc::new(|_: &str| {}),
    }
}

fn change_password(vault: &FakeVault, from: &str, to: &str) {
    for value in vault.entries.lock().unwrap().values_mut() {
        *value = value.replace(from, to);
    }
}

#[tokio::test]
async fn a_second_window_takes_the_list_the_first_one_just_got() {
    let server = FakeServer::start(Script {
        inbox: vec![plain_mail(1, "n", "body")],
        ..Script::default()
    })
    .await;
    let (mut deps, _) = server.deps();
    let wall = FakeWall::at(MORNING);
    deps.wall = wall.wall();
    let account = connected(&deps).await;
    let first = read(quiet(&account), &deps).await;
    assert_eq!(first.listed_at, Some(MORNING));
    let before = logins(&server);
    wall.pass(Duration::from_secs(60));
    let second = read(quiet(&account), &deps).await;
    assert_eq!((second.items.len(), second.listed_at), (1, Some(MORNING)));
    assert_eq!(logins(&server), before);

    wall.pass(Duration::from_secs(120));
    read(quiet(&account), &deps).await;
    assert_eq!(logins(&server), before + 1);
    let fresh = MailListRequest {
        is_fresh: true,
        ..quiet(&account)
    };
    read(fresh, &deps).await;
    assert_eq!(logins(&server), before + 2);
}

#[tokio::test]
async fn news_of_a_server_is_read_even_after_a_recent_list() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    read(quiet(&account), &deps).await;
    let set = WatchSet::default();
    set.replace(plan("main", vec![account.clone()], &deps))
        .unwrap();
    eventually(|| count_of(&server, "IDLE") == 1).await;
    server.news.send("* 4 EXISTS".to_string()).unwrap();
    let slot = deps.cache.slot(&account.id);
    eventually(|| slot.has_news.load(Ordering::SeqCst)).await;
    let before = logins(&server);
    read(quiet(&account), &deps).await;
    assert_eq!(logins(&server), before + 1);
    read(quiet(&account), &deps).await;
    assert_eq!(logins(&server), before + 1);
}

#[tokio::test]
async fn a_refused_password_is_tried_again_by_itself_once_an_hour() {
    let server = FakeServer::start(Script::default()).await;
    let (mut deps, vault) = server.deps();
    let wall = FakeWall::at(MORNING);
    deps.wall = wall.wall();
    let account = connected(&deps).await;
    change_password(&vault, "\u{e8}", "e");
    let by_itself = MailListRequest {
        is_fresh: true,
        ..quiet(&account)
    };
    let list = read(by_itself.clone(), &deps).await;
    assert_eq!(list.failed_accounts[0].kind, "sign_in_refused");
    let before = logins(&server);
    for _ in 0..3 {
        wall.pass(Duration::from_secs(300));
        let list = read(by_itself.clone(), &deps).await;
        assert_eq!(list.failed_accounts[0].kind, "sign_in_refused");
    }
    let visit = MailListRequest {
        can_open_mail: true,
        ..quiet(&account)
    };
    let list = read(visit.clone(), &deps).await;
    assert_eq!(list.failed_accounts[0].kind, "sign_in_refused");
    assert_eq!(logins(&server), before);
    let pressed = MailListRequest {
        is_fresh: true,
        is_pressed: true,
        ..visit
    };
    read(pressed, &deps).await;
    assert_eq!(logins(&server), before + 1);
    wall.pass(Duration::from_secs(3_600));
    read(by_itself, &deps).await;
    assert_eq!(logins(&server), before + 2);
}

#[tokio::test]
async fn each_window_keeps_its_own_mailboxes_watched() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, _) = server.deps();
    let first = connected(&deps).await;
    let second = connected(&deps).await;
    let mut both = vec![first.id.clone(), second.id.clone()];
    both.sort();
    let set = WatchSet::default();
    let shared = || vec![first.clone(), second.clone()];
    set.replace(plan("main", vec![first.clone()], &deps))
        .unwrap();
    set.replace(plan("workspace-2", shared(), &deps)).unwrap();
    assert_eq!(set.running(), both);
    eventually(|| count_of(&server, "IDLE") == 2).await;
    set.replace(plan("main", Vec::new(), &deps)).unwrap();
    assert_eq!(set.running(), both);
    set.replace(plan("main", vec![first.clone()], &deps))
        .unwrap();
    assert_eq!(set.running(), both);
    set.leave("workspace-2");
    assert_eq!(set.running(), std::slice::from_ref(&first.id));
    set.leave("main");
    assert!(set.running().is_empty());
    eventually(|| server.open_connections() == 0).await;
}

#[tokio::test]
async fn a_restart_opens_a_new_connection_and_a_watch_that_ended_can_begin_again() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, vault) = server.deps();
    let account = connected(&deps).await;
    eventually(|| server.open_connections() == 0).await;
    let set = WatchSet::default();
    let first = || plan("main", vec![account.clone()], &deps);
    let again = || WatchPlan {
        is_restart: true,
        ..first()
    };
    set.replace(first()).unwrap();
    eventually(|| count_of(&server, "IDLE") == 1).await;
    set.replace(again()).unwrap();
    eventually(|| count_of(&server, "IDLE") == 2).await;
    eventually(|| server.open_connections() == 1).await;

    let good = vault.entries.lock().unwrap().clone();
    change_password(&vault, "\u{e8}", "e");
    set.replace(again()).unwrap();
    eventually(|| set.running().is_empty()).await;
    *vault.entries.lock().unwrap() = good;
    set.replace(first()).unwrap();
    eventually(|| count_of(&server, "IDLE") == 3).await;
}
