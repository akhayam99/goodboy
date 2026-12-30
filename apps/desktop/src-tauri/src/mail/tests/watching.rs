use std::sync::{Arc, Mutex};
use std::time::Duration;

use super::fake_server::*;
use crate::mail::account::Deps;
use crate::mail::mac::test_support::FakeWall;
use crate::mail::watch::{Notify, WatchPlan, WatchSet, WatchTimings};
use crate::mail::wire::MailAccount;

fn timings() -> WatchTimings {
    WatchTimings {
        renew: Duration::from_secs(30),
        look_awake: Duration::from_millis(20),
        noop: Duration::from_millis(20),
        after_fetch: [Duration::from_secs(30); 3],
        backoff_first: Duration::from_millis(20),
        backoff_most: Duration::from_millis(80),
        healthy_after: Duration::from_secs(30),
        throttle: Duration::from_millis(300),
        refused_pause: Duration::from_millis(20),
    }
}

#[derive(Clone, Default)]
struct Heard(Arc<Mutex<Vec<String>>>);

impl Heard {
    fn count(&self) -> usize {
        self.0.lock().unwrap().len()
    }

    fn notify(&self) -> Notify {
        let heard = self.0.clone();
        Arc::new(move |id: &str| heard.lock().unwrap().push(id.to_string()))
    }
}

fn plan(accounts: Vec<MailAccount>, deps: &Deps, heard: &Heard) -> WatchPlan {
    WatchPlan {
        window: "main".to_string(),
        is_restart: false,
        accounts,
        deps: deps.clone(),
        timings: timings(),
        notify: heard.notify(),
    }
}

fn count_of(server: &FakeServer, wanted: &str) -> usize {
    server
        .commands()
        .iter()
        .filter(|command| command.as_str() == wanted)
        .count()
}

#[tokio::test]
async fn idle_news_is_told_once_per_window_and_an_empty_set_closes_everything() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    eventually(|| server.open_connections() == 0).await;
    let (set, heard) = (WatchSet::default(), Heard::default());
    set.replace(plan(vec![account.clone()], &deps, &heard))
        .unwrap();
    eventually(|| count_of(&server, "IDLE") == 1).await;
    server.news.send("* OK still here".to_string()).unwrap();
    tokio::time::sleep(Duration::from_millis(40)).await;
    assert_eq!(heard.count(), 0);
    for number in 1..=20 {
        server.news.send(format!("* {number} EXISTS")).unwrap();
    }
    eventually(|| heard.count() == 1).await;
    tokio::time::sleep(Duration::from_millis(100)).await;
    assert_eq!(heard.count(), 1);
    eventually(|| heard.count() == 2).await;
    tokio::time::sleep(Duration::from_millis(400)).await;
    assert_eq!(heard.count(), 2);
    assert_eq!(heard.0.lock().unwrap()[0], account.id);
    set.replace(plan(Vec::new(), &deps, &heard)).unwrap();
    assert!(set.running().is_empty());
    eventually(|| server.open_connections() == 0).await;
}

#[tokio::test]
async fn the_same_set_keeps_its_task_and_a_renewal_sends_done() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    eventually(|| server.open_connections() == 0).await;
    let (set, heard) = (WatchSet::default(), Heard::default());
    let mut quick = plan(vec![account.clone()], &deps, &heard);
    quick.timings.renew = Duration::from_millis(30);
    set.replace(quick).unwrap();
    eventually(|| count_of(&server, "DONE") >= 2).await;
    set.replace(plan(vec![account.clone()], &deps, &heard))
        .unwrap();
    assert_eq!(set.running(), vec![account.id.clone()]);
    assert_eq!(server.open_connections(), 1);
    set.stop(&account.id);
    eventually(|| server.open_connections() == 0).await;
}

#[tokio::test]
async fn a_mac_that_slept_checks_its_connection_as_soon_as_it_wakes() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let wall = FakeWall::at(1_766_600_000_000);
    let deps = Deps {
        wall: wall.wall(),
        ..deps
    };
    let (set, heard) = (WatchSet::default(), Heard::default());
    set.replace(plan(vec![account], &deps, &heard)).unwrap();
    eventually(|| count_of(&server, "IDLE") == 1).await;
    tokio::time::sleep(Duration::from_millis(100)).await;
    assert_eq!(count_of(&server, "DONE"), 0);
    wall.pass(Duration::from_secs(8 * 60 * 60));
    eventually(|| count_of(&server, "DONE") == 1).await;
    eventually(|| count_of(&server, "IDLE") == 2).await;
    tokio::time::sleep(Duration::from_millis(100)).await;
    assert_eq!(count_of(&server, "DONE"), 1);
}

#[tokio::test]
async fn a_dropped_set_leaves_no_task_and_no_connection() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let (set, heard) = (WatchSet::default(), Heard::default());
    set.replace(plan(vec![account], &deps, &heard)).unwrap();
    eventually(|| count_of(&server, "IDLE") == 1).await;
    drop(set);
    eventually(|| server.open_connections() == 0).await;
}

#[tokio::test]
async fn a_lost_connection_is_opened_again_and_reported_as_news() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let (set, heard) = (WatchSet::default(), Heard::default());
    set.replace(plan(vec![account], &deps, &heard)).unwrap();
    eventually(|| count_of(&server, "IDLE") == 1).await;
    server.news.send("hang up".to_string()).unwrap();
    eventually(|| count_of(&server, "IDLE") == 2).await;
    eventually(|| heard.count() == 1).await;
}

#[tokio::test]
async fn a_server_without_idle_is_asked_with_noop() {
    let server = FakeServer::start(Script {
        capabilities: "IMAP4rev1",
        ..Script::default()
    })
    .await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let (set, heard) = (WatchSet::default(), Heard::default());
    set.replace(plan(vec![account], &deps, &heard)).unwrap();
    eventually(|| count_of(&server, "NOOP") >= 2).await;
    assert_eq!(heard.count(), 0);
    server.news.send("* 4 EXISTS".to_string()).unwrap();
    eventually(|| heard.count() == 1).await;
    assert_eq!(count_of(&server, "IDLE"), 0);
}

#[tokio::test]
async fn a_refused_sign_in_stops_the_watch_instead_of_trying_again() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, vault) = server.deps();
    let account = connected(&deps).await;
    for value in vault.entries.lock().unwrap().values_mut() {
        *value = value.replace('\u{e8}', "e");
    }
    let (set, heard) = (WatchSet::default(), Heard::default());
    set.replace(plan(vec![account], &deps, &heard)).unwrap();
    eventually(|| set.running().is_empty()).await;
    tokio::time::sleep(Duration::from_millis(150)).await;
    assert_eq!(count_of(&server, "LOGIN ? ?"), 2);
}

#[tokio::test]
async fn an_id_goodboy_did_not_make_is_refused_and_nothing_starts() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, _) = server.deps();
    let mut account = connected(&deps).await;
    account.id = "../secret".to_string();
    let (set, heard) = (WatchSet::default(), Heard::default());
    let error = set.replace(plan(vec![account], &deps, &heard)).unwrap_err();
    assert_eq!(error.kind(), "refused");
    assert!(set.running().is_empty());
}

#[tokio::test]
async fn a_flag_change_is_not_news() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let (set, heard) = (WatchSet::default(), Heard::default());
    set.replace(plan(vec![account], &deps, &heard)).unwrap();
    eventually(|| count_of(&server, "IDLE") == 1).await;
    server
        .news
        .send("* 4 FETCH (FLAGS (\\Seen))".to_string())
        .unwrap();
    server.news.send("* 1 RECENT".to_string()).unwrap();
    tokio::time::sleep(Duration::from_millis(100)).await;
    assert_eq!(heard.count(), 0);
    server.news.send("* 5 EXISTS".to_string()).unwrap();
    eventually(|| heard.count() == 1).await;
}

#[tokio::test]
async fn a_refusal_after_a_good_sign_in_is_tried_again_before_the_watch_stops() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, vault) = server.deps();
    let account = connected(&deps).await;
    let (set, heard) = (WatchSet::default(), Heard::default());
    set.replace(plan(vec![account], &deps, &heard)).unwrap();
    eventually(|| count_of(&server, "IDLE") == 1).await;
    for value in vault.entries.lock().unwrap().values_mut() {
        *value = value.replace('\u{e8}', "e");
    }
    server.news.send("hang up".to_string()).unwrap();
    eventually(|| set.running().is_empty()).await;
    assert_eq!(count_of(&server, "LOGIN ? ?"), 6);
}
