use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use crate::mail::error::MailError;
use crate::mail::list::list_with;
use crate::mail::mac::boxes::Folders;
use crate::mail::mac::bridge::{fault_of, MacAccess, MacAsk, MacScript};
use crate::mail::mac::news::{newest_of, News};
use crate::mail::mac::test_support::{deps_of, joined, mac_account, FakeMail};
use crate::mail::text::text_with;
use crate::mail::watch::{Notify, WatchPlan, WatchSet, WatchTimings};
use crate::mail::wire::{MailBoxName, MailListRequest};

const LEASE: &str =
    "From: mara@harborline.example\nSubject: Sign the lease\nMessage-ID: <one@harborline.example>\n\nBy Friday?\n";

fn request() -> MailListRequest {
    MailListRequest {
        accounts: vec![mac_account("robin@acme.example")],
        since: 1_750_000_000_000,
        can_open_mail: false,
        is_fresh: false,
        is_pressed: false,
    }
}

fn found(records: &[&[&str]], wanted: MailBoxName) -> Option<String> {
    let records: Vec<Vec<&str>> = records.iter().map(|fields| fields.to_vec()).collect();
    Folders::of(&records).path_of(wanted)
}

fn account(ask: &MacAsk) -> Result<String, MailError> {
    let is_inbox = ask.args.get(2).is_some_and(|path| path == "INBOX");
    Ok(match ask.script {
        MacScript::Boxes => joined(
            ask,
            &[
                &["box", "INBOX"],
                &["box", "Northwind"],
                &["box", "[Gmail]", "Posta inviata"],
                &["box", "Clients", "Northwind"],
            ],
        ),
        MacScript::Newest if is_inbox => {
            joined(ask, &[&["1"], &["11", "2026-12-26T09:00:00", "900"]])
        }
        MacScript::Newest => joined(ask, &[&["1"], &["21", "2026-12-26T11:00:00", "500"]]),
        MacScript::Mails => {
            let uid = ask.args[5].as_str();
            joined(ask, &[&[uid, "source", LEASE]])
        }
        MacScript::Open => joined(ask, &[&["21", "source", LEASE]]),
        _ => String::new(),
    })
}

fn failing(script: MacScript, path: &'static str, number: i32) -> Arc<FakeMail> {
    FakeMail::new(
        MacAccess::Ready,
        Box::new(
            move |ask| match ask.script == script && ask.args[2] == path {
                true => Err(fault_of(ask.script, number)),
                false => account(ask),
            },
        ),
    )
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

#[test]
fn a_mailbox_is_named_by_every_folder_that_holds_it() {
    for (records, path) in [
        (
            &[&["box", "[Gmail]", "Sent Mail"][..]][..],
            "[Gmail]/Sent Mail",
        ),
        (
            &[&["box", "[Gmail]", "Posta inviata"]],
            "[Gmail]/Posta inviata",
        ),
        (&[&["box", "Sent Messages"]], "Sent Messages"),
        (&[&["box", "INBOX", "Sent"]], "INBOX/Sent"),
        (&[&["box", "Clients", "Acme", "Sent"]], "Clients/Acme/Sent"),
        (
            &[
                &["box", "Archive", "Sent"],
                &["box", "[Gmail]", "Sent Mail"],
            ],
            "[Gmail]/Sent Mail",
        ),
        (&[&["box", "Archive", "Sent"], &["box", "Sent"]], "Sent"),
    ] {
        assert_eq!(found(records, MailBoxName::Sent).as_deref(), Some(path));
    }
}

#[test]
fn the_inbox_is_the_one_of_the_account_and_not_a_folder_with_its_name() {
    for (records, path) in [
        (
            &[&["box", "Clients", "Inbox"][..], &["box", "INBOX"]][..],
            Some("INBOX"),
        ),
        (
            &[&["box", "Clients", "Inbox"], &["box", "Posta in arrivo"]],
            Some("Posta in arrivo"),
        ),
        (&[&["box", "Clients", "Inbox"]], None),
        (&[&["box", "Clients/Inbox"]], None),
    ] {
        assert_eq!(found(records, MailBoxName::Inbox).as_deref(), path);
    }
}

#[test]
fn mail_says_which_folder_is_the_sent_one_in_a_language_we_do_not_know() {
    let odeslane = [
        &["sent", "[Gmail]", "Odeslan\u{e1} po\u{161}ta"][..],
        &["box", "INBOX"],
        &["box", "Clients", "Sent"],
        &["box", "[Gmail]", "Odeslan\u{e1} po\u{161}ta"],
    ];
    assert_eq!(
        found(&odeslane, MailBoxName::Sent).as_deref(),
        Some("[Gmail]/Odeslan\u{e1} po\u{161}ta")
    );
    let unlisted = [&["sent", "Everything", "Sent"][..], &["box", "Sent"]];
    assert_eq!(found(&unlisted, MailBoxName::Sent).as_deref(), Some("Sent"));
}

#[test]
fn a_folder_with_a_slash_in_its_name_is_not_a_nested_sent_folder() {
    let records = [&["box", "Not/Sent"][..], &["box", "INBOX"]];
    assert_eq!(found(&records, MailBoxName::Sent), None);
}

#[tokio::test]
async fn an_account_with_nested_folders_is_read_whole() {
    let deps = deps_of(FakeMail::new(MacAccess::Ready, Box::new(account)));
    let list = list_with(request(), &deps).await;
    assert!(list.failed_accounts.is_empty() && list.sent_missing.is_empty());
    assert_eq!(list.items.len(), 2);
}

#[tokio::test]
async fn a_sent_folder_that_fails_leaves_the_inbox_on_the_page() {
    let sent = "[Gmail]/Posta inviata";
    for (script, number) in [
        (MacScript::Newest, -1728),
        (MacScript::Newest, -10_000),
        (MacScript::Mails, -1728),
    ] {
        let mac = failing(script, sent, number);
        let deps = deps_of(mac.clone());
        let list = list_with(request(), &deps).await;
        assert!(list.failed_accounts.is_empty(), "{number}");
        assert_eq!(list.items.len(), 1, "{number}");
        assert_eq!(list.sent_missing, [mac_account("").id], "{number}");
        let asked = mac.count(MacScript::Newest);
        list_with(request(), &deps).await;
        assert_eq!(mac.count(MacScript::Newest), asked, "{number}");
    }
}

#[tokio::test]
async fn an_inbox_that_fails_is_a_problem_and_sent_mail_still_shows() {
    for (script, number, kind) in [
        (MacScript::Newest, -1728, "mac_folder"),
        (MacScript::Mails, -1719, "mac_loading"),
    ] {
        let deps = deps_of(failing(script, "INBOX", number));
        let list = list_with(request(), &deps).await;
        assert_eq!(list.failed_accounts[0].kind, kind);
        assert_eq!(list.items.len(), 1, "{kind}");
    }
}

#[tokio::test]
async fn an_account_without_an_inbox_is_never_an_empty_one() {
    const NONE: &[&[&str]] = &[];
    const ONLY_SENT: &[&[&str]] = &[&["box", "[Gmail]", "Posta inviata"]];
    const CUT: &[&[&str]] = &[&["box", "Notes"], &["cut"]];
    for (boxes, kind) in [
        (NONE, "mac_loading"),
        (ONLY_SENT, "mac_folder"),
        (CUT, "mac_loading"),
    ] {
        let mac = FakeMail::new(
            MacAccess::Ready,
            Box::new(move |ask| match ask.script {
                MacScript::Boxes => Ok(joined(ask, boxes)),
                _ => account(ask),
            }),
        );
        let list = list_with(request(), &deps_of(mac)).await;
        assert_eq!(list.failed_accounts[0].kind, kind);
    }
}

#[tokio::test]
async fn an_account_without_sent_mail_misses_nothing() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| match ask.script {
            MacScript::Boxes => Ok(joined(ask, &[&["box", "INBOX"], &["box", "Notes"]])),
            _ => account(ask),
        }),
    );
    let list = list_with(request(), &deps_of(mac)).await;
    assert!(list.failed_accounts.is_empty() && list.sent_missing.is_empty());
    assert_eq!(list.items.len(), 1);
}

#[tokio::test]
async fn a_mail_that_is_not_downloaded_is_missed_and_never_an_empty_mail() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| match ask.script {
            MacScript::Mails if ask.args[2] == "INBOX" => {
                Ok(joined(ask, &[&["11", "source", "missing value"]]))
            }
            MacScript::Open => Ok(joined(ask, &[&["11", "source", "missing value"]])),
            _ => account(ask),
        }),
    );
    let deps = deps_of(mac);
    let list = list_with(request(), &deps).await;
    assert_eq!((list.items.len(), list.missed), (1, 1));
    let robin = mac_account("robin@acme.example");
    let text = text_with(&robin, MailBoxName::Inbox, 11, &deps).await;
    assert_eq!(text.unwrap_err().kind(), "mac_loading");
}

#[tokio::test]
async fn mail_that_keeps_arriving_is_news_and_not_an_error() {
    let count = Arc::new(AtomicUsize::new(689));
    let total = count.clone();
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(move |ask| match ask.script {
            MacScript::Newest if ask.args[2] == "INBOX" => {
                let total = total.fetch_add(30, Ordering::SeqCst).to_string();
                Ok(joined(
                    ask,
                    &[&[total.as_str()], &["11", "2026-12-26T09:00:00", "900"]],
                ))
            }
            _ => account(ask),
        }),
    );
    let deps = deps_of(mac);
    for _ in 0..3 {
        let list = list_with(request(), &deps).await;
        assert!(list.failed_accounts.is_empty() && list.sent_missing.is_empty());
        assert_eq!(list.items.len(), 2);
    }
    let robin = mac_account("robin@acme.example");
    let mut seen = News::default();
    assert!(!seen.follow(newest_of(&deps, &robin).await.unwrap().unwrap()));
    assert!(seen.follow(newest_of(&deps, &robin).await.unwrap().unwrap()));
}

#[tokio::test]
async fn the_watcher_follows_the_inbox_while_sent_fails_and_tells_when_sent_is_back() {
    let is_back = Arc::new(AtomicBool::new(false));
    let has_sent = is_back.clone();
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(move |ask| match ask.script {
            MacScript::Newest if ask.args[2] != "INBOX" && !has_sent.load(Ordering::SeqCst) => {
                Err(fault_of(ask.script, -1728))
            }
            _ => account(ask),
        }),
    );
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
    until(|| mac.count(MacScript::Newest) >= 4).await;
    assert_eq!(*heard.lock().unwrap(), 0);
    is_back.store(true, Ordering::SeqCst);
    until(|| *heard.lock().unwrap() > 0).await;
    let asked = mac.count(MacScript::Newest);
    until(|| mac.count(MacScript::Newest) >= asked + 4).await;
    assert_eq!(*heard.lock().unwrap(), 1);
}

#[tokio::test]
async fn an_inbox_that_fails_at_the_first_mails_does_not_hide_the_sent_mail() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| match ask.script {
            MacScript::Newest if ask.args[2] == "INBOX" => {
                let uids: Vec<String> = (11..=40).map(|uid| uid.to_string()).collect();
                let mut rows: Vec<Vec<&str>> = vec![vec!["30"]];
                rows.extend(
                    uids.iter()
                        .map(|uid| vec![uid.as_str(), "2026-12-26T09:00:00", "900"]),
                );
                let rows: Vec<&[&str]> = rows.iter().map(Vec::as_slice).collect();
                Ok(joined(ask, &rows))
            }
            MacScript::Mails if ask.args[2] == "INBOX" => Err(fault_of(ask.script, -1728)),
            _ => account(ask),
        }),
    );
    let list = list_with(request(), &deps_of(mac)).await;
    assert_eq!(list.failed_accounts[0].kind, "mac_folder");
    assert_eq!(list.items.len(), 1);
    assert_eq!(list.items[0].mailbox, MailBoxName::Sent);
}

#[tokio::test]
async fn a_folder_that_comes_back_unchanged_is_news() {
    let is_lost = Arc::new(AtomicBool::new(false));
    let lost = is_lost.clone();
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(move |ask| match ask.script {
            MacScript::Newest if ask.args[2] != "INBOX" && lost.load(Ordering::SeqCst) => {
                Err(fault_of(ask.script, -1728))
            }
            _ => account(ask),
        }),
    );
    let deps = deps_of(mac);
    let robin = mac_account("robin@acme.example");
    let mut seen = News::default();
    for (is_away, has_news) in [(false, false), (true, false), (false, true), (false, false)] {
        is_lost.store(is_away, Ordering::SeqCst);
        let next = newest_of(&deps, &robin).await.unwrap().unwrap();
        assert_eq!(seen.follow(next), has_news);
    }
}
