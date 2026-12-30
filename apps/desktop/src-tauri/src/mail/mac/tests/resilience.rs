use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use crate::mail::account::Deps;
use crate::mail::cache::LastRead;
use crate::mail::error::MailError;
use crate::mail::list::list_with;
use crate::mail::mac::bridge::{closed, MacAccess, MacAsk, MacMail, MacScript};
use crate::mail::mac::news::{newest_of, News};
use crate::mail::mac::test_support::{deps_of, joined, mac_account, FakeMail};
use crate::mail::mime::parts::parts_of;
use crate::mail::watch::{Notify, WatchPlan, WatchSet, WatchTimings};
use crate::mail::wire::{MailAccount, MailBoxName, MailListRequest};
use crate::util::test_time::at_most;

const LEASE: &str = "From: Mara Lin <mara@harborline.example>\nSubject: Sign the lease\nMessage-ID: <one@harborline.example>\n\nCan you sign by Friday?\n";

fn request(accounts: Vec<MailAccount>) -> MailListRequest {
    MailListRequest {
        accounts,
        since: 1_750_000_000_000,
        can_open_mail: true,
        is_fresh: false,
        is_pressed: false,
    }
}

fn one_mail(ask: &MacAsk) -> Result<String, MailError> {
    Ok(match ask.script {
        MacScript::Boxes => joined(ask, &[&["box", "INBOX"]]),
        MacScript::Newest => joined(ask, &[&["1"], &["11", "2026-12-26T09:00:00", "900"]]),
        MacScript::Mails => joined(ask, &[&["11", "source", LEASE]]),
        _ => String::new(),
    })
}

fn second_account() -> MailAccount {
    MailAccount {
        id: "fedcba9876543210fedcba9876543210".to_string(),
        mac_id: Some("BBBB-2".to_string()),
        ..mac_account("robin@northwind.example")
    }
}

#[tokio::test]
async fn a_mail_missed_twice_comes_when_mail_can_give_it() {
    let asked = Arc::new(AtomicUsize::new(0));
    let count = asked.clone();
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(move |ask| match ask.script {
            MacScript::Mails if count.fetch_add(1, Ordering::SeqCst) < 2 => {
                Ok(joined(ask, &[&["11", "missed"]]))
            }
            _ => one_mail(ask),
        }),
    );
    let deps = deps_of(mac);
    let account = mac_account("robin@acme.example");
    let mut last = 0;
    for _ in 0..5 {
        last = list_with(request(vec![account.clone()]), &deps)
            .await
            .items
            .len();
    }
    assert_eq!(last, 1);
}

#[tokio::test]
async fn a_mailbox_whose_mails_never_come_is_not_shown_as_an_empty_one() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| match ask.script {
            MacScript::Mails => Ok(joined(ask, &[&["11", "missed"]])),
            _ => one_mail(ask),
        }),
    );
    let deps = deps_of(mac);
    let account = mac_account("robin@acme.example");
    for _ in 0..3 {
        list_with(request(vec![account.clone()]), &deps).await;
    }
    let list = list_with(request(vec![account]), &deps).await;
    assert!(!list.failed_accounts.is_empty() || list.is_cut || list.is_partial);
}

#[tokio::test]
async fn one_slow_account_does_not_fail_the_other() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| {
            if ask.args.get(1).is_some_and(|id| id == "BBBB-2") {
                std::thread::sleep(Duration::from_millis(250));
            }
            one_mail(ask)
        }),
    );
    let mut deps = deps_of(mac);
    deps.limits.mac_account = Duration::from_millis(600);
    let accounts = vec![second_account(), mac_account("robin@acme.example")];
    let list = list_with(request(accounts), &deps).await;
    let failed: Vec<&str> = list
        .failed_accounts
        .iter()
        .map(|failure| failure.account_id.as_str())
        .collect();
    assert!(
        !failed.contains(&mac_account("robin@acme.example").id.as_str()),
        "{failed:?}"
    );
}

#[tokio::test]
async fn quitting_mail_during_a_look_does_not_ask_for_a_new_read() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(|_| Err(closed())));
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
            backoff_first: Duration::from_millis(40),
            backoff_most: Duration::from_millis(80),
            throttle: Duration::from_millis(1),
            ..WatchTimings::default()
        },
        notify,
    })
    .unwrap();
    tokio::time::sleep(Duration::from_millis(20)).await;
    *mac.access.lock().unwrap() = MacAccess::Closed;
    tokio::time::sleep(Duration::from_millis(400)).await;
    assert_eq!(*heard.lock().unwrap(), 0);
}

#[test]
fn a_hostile_mail_is_parsed_in_a_moment() {
    let deep = (0..5_000).fold(String::new(), |mail, level| {
        format!("{mail}Content-Type: multipart/mixed; boundary=b{level}\n\n--b{level}\n")
    });
    let same = "Content-Type: multipart/mixed; boundary=b\n\n--b\n".repeat(60_000);
    let many = format!(
        "Content-Type: multipart/mixed; boundary=b\n\n{}",
        "--b\nContent-Type: multipart/mixed; boundary=c\n\n--c\n".repeat(50_000)
    );
    let params = format!("Content-Type: text/plain{}\n\nx", ";a=b".repeat(700_000));
    let folded = format!("Content-Type: text/plain\n{}\nx", " a\n".repeat(900_000));
    let headers = format!("{}\nx", "A: b\n".repeat(600_000));
    let quoted = format!("Content-Type: text/plain; a=\"{}", "\\\"".repeat(1_400_000));
    for (name, mail) in [
        ("deep", deep),
        ("same", same),
        ("many", many),
        ("params", params),
        ("folded", folded),
        ("headers", headers),
        ("quoted", quoted),
    ] {
        let started = Instant::now();
        let (_, parts) = parts_of(mail.as_bytes());
        assert!(parts.len() <= 100, "{name}");
        assert!(
            started.elapsed() < at_most(Duration::from_secs(3)),
            "{name}"
        );
    }
}

#[tokio::test]
async fn a_hostile_page_opens_in_a_moment() {
    for (name, piece) in [
        ("open", "<"),
        ("tags", "<a "),
        ("nested", "<div>"),
        ("entities", "&"),
        ("comments", "<!--"),
        ("quotes", "<a href=\""),
        ("styles", "<style>"),
        ("closing", "</div>"),
        ("links", "http://a.example/"),
        ("addresses", "a@b.c "),
        ("words", "=?utf-8?B?"),
    ] {
        let page = piece.repeat(2_900_000 / piece.len());
        let mac = FakeMail::new(
            MacAccess::Ready,
            Box::new(move |ask| match ask.script {
                MacScript::Open => Ok(joined(
                    ask,
                    &[&[
                        "11",
                        "source",
                        &format!("Content-Type: text/html\n\n{page}"),
                    ]],
                )),
                _ => one_mail(ask),
            }),
        );
        let account = mac_account("robin@acme.example");
        let started = Instant::now();
        let deps = deps_of(mac);
        let text = crate::mail::text::text_with(&account, MailBoxName::Inbox, 11, &deps).await;
        assert!(text.is_ok(), "{name}");
        assert!(
            started.elapsed() < at_most(Duration::from_secs(3)),
            "{name}"
        );
    }
}

#[tokio::test]
async fn a_read_nobody_asked_for_never_can_open_mail() {
    let mac = FakeMail::new(MacAccess::Closed, Box::new(one_mail));
    let deps = deps_of(mac.clone());
    let mut quiet = request(vec![mac_account("robin@acme.example")]);
    quiet.can_open_mail = false;
    let list = list_with(quiet, &deps).await;
    assert_eq!(list.failed_accounts[0].kind, "mac_closed");
    assert_eq!(*mac.wakes.lock().unwrap(), 0);
    let asked = request(vec![mac_account("robin@acme.example")]);
    assert_eq!(list_with(asked, &deps).await.items.len(), 1);
    assert_eq!(*mac.wakes.lock().unwrap(), 1);
}

#[tokio::test]
async fn what_the_person_pressed_goes_before_the_reads_in_line() {
    let order = Arc::new(Mutex::new(Vec::new()));
    let told = order.clone();
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(move |ask| {
            told.lock().unwrap().push(ask.script);
            std::thread::sleep(Duration::from_millis(60));
            match ask.script {
                MacScript::Open => Ok(joined(ask, &[&["11", "source", LEASE]])),
                _ => one_mail(ask),
            }
        }),
    );
    let deps = deps_of(mac);
    let account = mac_account("robin@acme.example");
    let reads = tokio::spawn({
        let deps = deps.clone();
        let accounts = vec![second_account(), account.clone()];
        async move { list_with(request(accounts), &deps).await }
    });
    tokio::time::sleep(Duration::from_millis(30)).await;
    let text = crate::mail::text::text_with(&account, MailBoxName::Inbox, 11, &deps).await;
    assert!(text.is_ok());
    assert!(!reads.is_finished());
    reads.await.unwrap();
    let order = order.lock().unwrap();
    let place = order.iter().position(|script| *script == MacScript::Open);
    assert!(place.is_some_and(|place| place <= 4), "{order:?}");
}

fn empty_box(ask: &MacAsk) -> Result<String, MailError> {
    match ask.script {
        MacScript::Newest => Ok("0".to_string()),
        _ => one_mail(ask),
    }
}

#[tokio::test]
async fn an_empty_inbox_is_believed_only_at_the_second_equal_answer() {
    let deps = deps_of(FakeMail::new(MacAccess::Ready, Box::new(empty_box)));
    let account = mac_account("robin@acme.example");
    let first = list_with(request(vec![account.clone()]), &deps).await;
    assert!(first.is_waking && !first.is_partial && first.failed_accounts.is_empty());
    let second = list_with(request(vec![account]), &deps).await;
    assert!(!second.is_waking);
}

#[tokio::test]
async fn an_inbox_is_never_called_empty_while_mail_is_opening() {
    let deps = deps_of(FakeMail::new(MacAccess::Closed, Box::new(empty_box)));
    let account = mac_account("robin@acme.example");
    for _ in 0..4 {
        assert!(
            list_with(request(vec![account.clone()]), &deps)
                .await
                .is_waking
        );
    }
}

struct QuitsAfterOneLook {
    looks: AtomicUsize,
    wakes: AtomicUsize,
}

impl MacMail for QuitsAfterOneLook {
    fn access(&self) -> Result<MacAccess, MailError> {
        Ok(match self.looks.fetch_add(1, Ordering::SeqCst) {
            0 => MacAccess::Ready,
            _ => MacAccess::Closed,
        })
    }

    fn wake(&self) -> Result<bool, MailError> {
        self.wakes.fetch_add(1, Ordering::SeqCst);
        Ok(true)
    }

    fn run(&self, _ask: &MacAsk) -> Result<String, MailError> {
        Err(closed())
    }
}

#[tokio::test]
async fn mail_that_quits_during_a_quiet_read_stays_closed() {
    let mac = Arc::new(QuitsAfterOneLook {
        looks: AtomicUsize::new(0),
        wakes: AtomicUsize::new(0),
    });
    let deps = Deps {
        mac: mac.clone(),
        ..deps_of(FakeMail::new(MacAccess::Ready, Box::new(one_mail)))
    };
    let mut quiet = request(vec![mac_account("robin@acme.example")]);
    quiet.can_open_mail = false;
    let list = list_with(quiet, &deps).await;
    assert_eq!(list.failed_accounts[0].kind, "mac_closed");
    assert_eq!(mac.wakes.load(Ordering::SeqCst), 0);
}

#[tokio::test]
async fn a_retry_never_takes_the_closed_answer_of_a_quiet_read() {
    let mac = FakeMail::new(MacAccess::Closed, Box::new(one_mail));
    let deps = deps_of(mac.clone());
    let asked = request(vec![mac_account("robin@acme.example")]);
    let slot = deps.cache.slot(&asked.accounts[0].id);
    let mut quiet_read = slot.state.lock().await;
    quiet_read.belongs_to(&asked.accounts[0]);
    let since = asked.since;
    let retry = tokio::spawn({
        let deps = deps.clone();
        async move { list_with(asked, &deps).await }
    });
    tokio::time::sleep(Duration::from_millis(50)).await;
    quiet_read.last = Some(LastRead {
        since,
        failure: Some(closed()),
        is_partial: false,
    });
    slot.finished.fetch_add(1, Ordering::SeqCst);
    drop(quiet_read);
    let list = retry.await.unwrap();
    assert!(list.failed_accounts.is_empty());
    assert_eq!(list.items.len(), 1);
    assert_eq!(*mac.wakes.lock().unwrap(), 1);
}

#[tokio::test]
async fn a_helper_that_hangs_does_not_hold_the_whole_list() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| {
            if ask.script == MacScript::Boxes {
                std::thread::sleep(at_most(Duration::from_millis(1_500)));
            }
            one_mail(ask)
        }),
    );
    let mut deps = deps_of(mac);
    deps.limits.mac_wait = Duration::from_millis(200);
    let started = Instant::now();
    let list = list_with(request(vec![mac_account("robin@acme.example")]), &deps).await;
    assert!(started.elapsed() < at_most(Duration::from_millis(1_200)));
    assert_eq!(list.failed_accounts[0].kind, "timeout");
}

#[tokio::test]
async fn a_mail_sent_from_somewhere_else_is_news_too() {
    let sent = Arc::new(AtomicUsize::new(1));
    let count = sent.clone();
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(move |ask| match ask.script {
            MacScript::Boxes => Ok(joined(ask, &[&["box", "INBOX"], &["box", "Sent"]])),
            MacScript::Newest if ask.args[2] == "Sent" => {
                Ok(count.load(Ordering::SeqCst).to_string())
            }
            _ => one_mail(ask),
        }),
    );
    let deps = deps_of(mac.clone());
    let account = mac_account("robin@acme.example");
    let mut seen = News::default();
    assert!(!seen.follow(newest_of(&deps, &account).await.unwrap().unwrap()));
    assert!(!seen.follow(newest_of(&deps, &account).await.unwrap().unwrap()));
    sent.store(2, Ordering::SeqCst);
    assert!(seen.follow(newest_of(&deps, &account).await.unwrap().unwrap()));
    let asked = mac.asked.lock().unwrap();
    let mut looks = asked
        .iter()
        .filter(|(script, _)| *script == MacScript::Newest);
    assert!(looks.all(|(_, args)| args[3] == "0"), "a look lists mails");
}

#[tokio::test]
async fn a_mail_that_quits_after_an_empty_look_is_not_opening() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(empty_box));
    let deps = deps_of(mac.clone());
    let mut quiet = request(vec![mac_account("robin@acme.example")]);
    quiet.can_open_mail = false;
    assert!(list_with(quiet.clone(), &deps).await.is_waking);
    *mac.access.lock().unwrap() = MacAccess::Closed;
    let list = list_with(quiet, &deps).await;
    assert_eq!(list.failed_accounts[0].kind, "mac_closed");
    assert!(!list.is_waking);
}
