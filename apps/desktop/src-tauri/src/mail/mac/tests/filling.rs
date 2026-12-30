use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use crate::mail::account::Deps;
use crate::mail::error::MailError;
use crate::mail::list::list_with;
use crate::mail::mac::bridge::{fault_of, MacAccess, MacAsk, MacScript};
use crate::mail::mac::test_support::{deps_of, joined, mac_account, FakeMail};
use crate::mail::watch::{Notify, WatchPlan, WatchSet, WatchTimings};
use crate::mail::wire::{MailAccount, MailBoxName, MailList, MailListRequest};

const IN_BOX: usize = 500;

fn request(can_open_mail: bool) -> MailListRequest {
    MailListRequest {
        accounts: vec![mac_account("robin@acme.example")],
        since: 1_750_000_000_000,
        can_open_mail,
        is_fresh: false,
        is_pressed: false,
    }
}

fn is_look(ask: &MacAsk) -> bool {
    ask.script == MacScript::Newest && ask.args[3] == "0"
}

fn full(ask: &MacAsk) -> Result<String, MailError> {
    let mark = &ask.args[0];
    let field = format!("{mark}f");
    let rows = |rows: Vec<String>| rows.join(&format!("{mark}r"));
    Ok(match ask.script {
        MacScript::Boxes => joined(ask, &[&["box", "INBOX"], &["box", "Sent"]]),
        MacScript::Newest if is_look(ask) => IN_BOX.to_string(),
        MacScript::Newest => {
            let mut lines = vec![IN_BOX.to_string()];
            lines.extend((0..IN_BOX).map(|index| {
                let minute = IN_BOX - index;
                format!(
                    "{}{field}2026-12-26T{:02}:{:02}:00{field}80000",
                    1_000 - index,
                    minute / 60,
                    minute % 60
                )
            }));
            rows(lines)
        }
        MacScript::Mails => {
            let text = "a ".repeat(40_000);
            rows(
                ask.args[5..]
                    .iter()
                    .map(|uid| {
                        format!(
                            "{uid}{field}source{field}Message-ID: <{uid}@acme.example>\n\n{text}"
                        )
                    })
                    .collect(),
            )
        }
        _ => String::new(),
    })
}

fn cost(ask: &MacAsk) -> Duration {
    Duration::from_millis(match ask.script {
        MacScript::Boxes => 1_200,
        MacScript::Newest if is_look(ask) => 400,
        MacScript::Newest if ask.args[2] == "INBOX" => 1_400,
        MacScript::Newest => 600,
        MacScript::Mails => 46 * (ask.args.len() as u64 - 5),
        _ => 0,
    })
}

fn timed(
    answer: impl Fn(&MacAsk) -> Result<String, MailError> + Send + Sync + 'static,
) -> Arc<FakeMail> {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(answer));
    *mac.cost.lock().unwrap() = Some(cost);
    mac
}

fn passed(mac: &FakeMail) -> Duration {
    *mac.passed.lock().unwrap()
}

fn lists(mac: &FakeMail) -> usize {
    let asked = mac.asked.lock().unwrap();
    asked
        .iter()
        .filter(|(script, args)| *script == MacScript::Newest && args[3] != "0")
        .count()
}

fn uids(list: &MailList, mailbox: MailBoxName) -> Vec<u32> {
    list.items
        .iter()
        .filter(|mail| mail.mailbox == mailbox)
        .map(|mail| mail.uid)
        .collect()
}

async fn filled(deps: &Deps) -> (MailList, usize) {
    for round in 1..100 {
        let list = list_with(request(false), deps).await;
        if !list.is_partial {
            return (list, round);
        }
    }
    panic!("the filling never ends");
}

#[tokio::test]
async fn the_newest_mails_come_in_about_three_seconds() {
    let mac = timed(full);
    let list = list_with(request(true), &deps_of(mac.clone())).await;
    assert!(list.is_partial && list.failed_accounts.is_empty());
    let newest: Vec<u32> = (989..=1_000).rev().collect();
    assert_eq!(uids(&list, MailBoxName::Inbox), newest);
    let time = passed(&mac);
    assert!(time < Duration::from_millis(3_300), "{time:?}");
}

#[tokio::test]
async fn a_thousand_big_mails_come_newest_first_with_one_list_in_a_minute() {
    let mac = timed(full);
    let deps = deps_of(mac.clone());
    let mut rounds = 0;
    let list = loop {
        let list = list_with(request(rounds < 2), &deps).await;
        rounds += 1;
        assert!(rounds < 40, "the filling never ends");
        for mailbox in [MailBoxName::Inbox, MailBoxName::Sent] {
            let found = uids(&list, mailbox);
            let newest: Vec<u32> = (0..found.len() as u32).map(|index| 1_000 - index).collect();
            assert_eq!(found, newest);
        }
        if !list.is_partial {
            break list;
        }
    };
    assert_eq!(list.items.len(), 2 * IN_BOX);
    assert_eq!((mac.count(MacScript::Boxes), lists(&mac)), (1, 2));
    let time = passed(&mac);
    assert!(time < Duration::from_secs(55), "{time:?}");
    assert!(rounds <= 24, "{rounds}");

    let asked = mac.count(MacScript::Mails);
    list_with(request(false), &deps).await;
    assert_eq!(lists(&mac), 2);
    list_with(request(true), &deps).await;
    assert_eq!(lists(&mac), 4);
    assert_eq!(mac.count(MacScript::Mails), asked);
}

#[tokio::test]
async fn an_account_that_is_done_is_not_listed_again_while_another_fills() {
    let mac = timed(|ask| {
        let is_small = ask.args[1] == "BBBB-2" && ask.script == MacScript::Newest;
        match is_small {
            true => Ok(joined(
                ask,
                &[&["1"], &["11", "2026-12-26T09:00:00", "900"]],
            )),
            false => full(ask),
        }
    });
    let deps = deps_of(mac.clone());
    let small = MailAccount {
        id: "fedcba9876543210fedcba9876543210".to_string(),
        mac_id: Some("BBBB-2".to_string()),
        ..mac_account("robin@northwind.example")
    };
    let accounts = vec![mac_account("robin@acme.example"), small];
    let mut rounds = 0;
    loop {
        let list = list_with(
            MailListRequest {
                accounts: accounts.clone(),
                ..request(false)
            },
            &deps,
        )
        .await;
        rounds += 1;
        assert!(rounds < 40, "the filling never ends");
        if !list.is_partial {
            assert_eq!(list.items.len(), 2 * IN_BOX + 2);
            break;
        }
    }
    assert_eq!((mac.count(MacScript::Boxes), lists(&mac)), (2, 4));
}

#[tokio::test]
async fn a_list_that_got_old_is_asked_again() {
    let mac = timed(full);
    let deps = deps_of(mac.clone());
    list_with(request(false), &deps).await;
    list_with(request(false), &deps).await;
    assert_eq!((mac.count(MacScript::Boxes), lists(&mac)), (1, 2));
    mac.pass(deps.limits.recent);
    list_with(request(false), &deps).await;
    assert_eq!((mac.count(MacScript::Boxes), lists(&mac)), (2, 4));
}

#[tokio::test]
async fn news_during_a_filling_asks_for_the_list_again() {
    let looks = AtomicUsize::new(0);
    let mac = timed(move |ask| {
        let is_later =
            is_look(ask) && ask.args[2] == "INBOX" && looks.fetch_add(1, Ordering::SeqCst) > 0;
        match is_later {
            true => Ok("501".to_string()),
            false => full(ask),
        }
    });
    let deps = deps_of(mac.clone());
    list_with(request(false), &deps).await;
    assert_eq!(lists(&mac), 1);
    let heard = Arc::new(Mutex::new(0usize));
    let told = heard.clone();
    let notify: Notify = Arc::new(move |_: &str| *told.lock().unwrap() += 1);
    let set = WatchSet::default();
    set.replace(WatchPlan {
        window: "main".to_string(),
        is_restart: false,
        accounts: vec![mac_account("robin@acme.example")],
        deps: deps.clone(),
        timings: WatchTimings {
            noop: Duration::from_millis(20),
            throttle: Duration::from_millis(1),
            ..WatchTimings::default()
        },
        notify,
    })
    .unwrap();
    for _ in 0..200 {
        if *heard.lock().unwrap() > 0 {
            break;
        }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    drop(set);
    assert_eq!(*heard.lock().unwrap(), 1);
    list_with(request(false), &deps).await;
    assert_eq!(lists(&mac), 3);
    list_with(request(false), &deps).await;
    assert_eq!(lists(&mac), 3);
}

fn stumbling(faults: std::ops::Range<usize>) -> Arc<FakeMail> {
    let asked = AtomicUsize::new(0);
    timed(move |ask| {
        let is_fault = ask.script == MacScript::Mails
            && faults.contains(&asked.fetch_add(1, Ordering::SeqCst));
        match is_fault {
            true => Err(fault_of(ask.script, -10_000)),
            false => full(ask),
        }
    })
}

#[tokio::test]
async fn one_fault_in_the_middle_does_not_end_the_filling() {
    let (list, _) = filled(&deps_of(stumbling(20..21))).await;
    assert!(list.failed_accounts.is_empty());
    assert_eq!(uids(&list, MailBoxName::Inbox).len(), IN_BOX);
}

#[tokio::test]
async fn faults_that_repeat_end_the_filling_and_keep_what_came() {
    let (list, rounds) = filled(&deps_of(stumbling(1..usize::MAX))).await;
    assert_eq!(list.failed_accounts[0].kind, "mac_mail");
    assert_eq!((list.items.len(), rounds), (12, 4));
}

#[tokio::test]
async fn mail_that_closes_ends_the_filling_at_once() {
    let mac = timed(full);
    let deps = deps_of(mac.clone());
    assert!(list_with(request(false), &deps).await.is_partial);
    *mac.access.lock().unwrap() = MacAccess::Closed;
    let list = list_with(request(false), &deps).await;
    assert!(!list.is_partial);
    assert_eq!(list.failed_accounts[0].kind, "mac_closed");
    assert_eq!(list.items.len(), 12);
    assert_eq!(*mac.wakes.lock().unwrap(), 0);
}
