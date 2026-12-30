use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::Duration;

use super::answer;
use crate::mail::account::Deps;
use crate::mail::draft::put_draft_with;
use crate::mail::error::MailError;
use crate::mail::list::list_with;
use crate::mail::mac::bridge::{fault_of, MacAccess, MacAsk, MacScript};
use crate::mail::mac::news::{newest_of, News};
use crate::mail::mac::test_support::{deps_of, joined, mac_account, FakeMail};
use crate::mail::text::text_with;
use crate::mail::wire::{MailBoxName, MailList, MailListRequest};

const LEASE: &str = "From: mara@harborline.example\nSubject: Sign the lease\n\nBy Friday?\n";
const IN_BOX: u32 = 40;

fn quick(_: &MacAsk) -> Duration {
    Duration::from_millis(50)
}

fn timed(
    answer: impl Fn(&MacAsk) -> Result<String, MailError> + Send + Sync + 'static,
) -> Arc<FakeMail> {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(answer));
    *mac.cost.lock().unwrap() = Some(quick);
    mac
}

fn account(ask: &MacAsk) -> Result<String, MailError> {
    let mark = ask.args.first().cloned().unwrap_or_default();
    Ok(match ask.script {
        MacScript::Alive => "1".to_string(),
        MacScript::Boxes => joined(ask, &[&["box", "INBOX"], &["box", "Sent"]]),
        MacScript::Newest if ask.args[2] == "Sent" => "0".to_string(),
        MacScript::Newest => {
            let mut lines = vec![IN_BOX.to_string()];
            lines.extend(
                (1..=IN_BOX).map(|uid| format!("{uid}{mark}f2026-12-26T09:{uid:02}:00{mark}f900")),
            );
            lines.join(&format!("{mark}r"))
        }
        MacScript::Mails => ask.args[5..]
            .iter()
            .map(|uid| format!("{uid}{mark}fsource{mark}f{LEASE}"))
            .collect::<Vec<_>>()
            .join(&format!("{mark}r")),
        _ => String::new(),
    })
}

async fn read(deps: &Deps) -> MailList {
    let request = MailListRequest {
        accounts: vec![mac_account("robin@acme.example")],
        since: 1_750_000_000_000,
        can_open_mail: false,
        is_fresh: false,
        is_pressed: false,
    };
    list_with(request, deps).await
}

fn asked(mac: &FakeMail) -> usize {
    mac.asked.lock().unwrap().len()
}

#[tokio::test]
async fn after_a_time_out_mail_is_asked_nothing_until_it_answers_a_tiny_question() {
    let is_frozen = Arc::new(AtomicBool::new(true));
    let frozen = is_frozen.clone();
    let mac = timed(move |ask| match frozen.load(Ordering::SeqCst) {
        true if ask.script != MacScript::Boxes => Err(fault_of(ask.script, -1712)),
        _ => account(ask),
    });
    let deps = deps_of(mac.clone());
    let robin = mac_account("robin@acme.example");
    let list = read(&deps).await;
    assert!(list.is_busy && list.is_partial && list.failed_accounts.is_empty());
    assert_eq!(list.wait_ms, 30_000);
    assert_eq!((asked(&mac), mac.count(MacScript::Newest)), (2, 1));

    assert!(read(&deps).await.is_busy);
    let text = text_with(&robin, MailBoxName::Inbox, 11, &deps).await;
    assert_eq!(text.unwrap_err().kind(), "mac_busy");
    let draft = put_draft_with(answer("mara@harborline.example"), &deps).await;
    assert_eq!(draft.unwrap_err().kind(), "mac_busy");
    let look = newest_of(&deps, &robin).await;
    assert_eq!(look.unwrap_err().kind(), "mac_busy");
    assert_eq!(asked(&mac), 2);

    for (rest, next) in [(30, 60), (60, 120), (120, 300), (300, 300)] {
        mac.pass(Duration::from_secs(rest));
        let list = read(&deps).await;
        assert!(list.is_busy);
        assert_eq!(list.wait_ms, next * 1_000);
    }
    assert_eq!((asked(&mac), mac.count(MacScript::Alive)), (6, 4));

    is_frozen.store(false, Ordering::SeqCst);
    mac.pass(Duration::from_secs(300));
    let list = read(&deps).await;
    assert!(!list.is_busy && !list.items.is_empty());
    assert_eq!(mac.count(MacScript::Alive), 5);
}

#[tokio::test]
async fn a_mail_that_closes_is_not_busy_any_more() {
    let count = AtomicUsize::new(0);
    let mac = timed(move |ask| {
        let is_first = ask.script == MacScript::Newest && count.fetch_add(1, Ordering::SeqCst) == 0;
        match is_first {
            true => Err(fault_of(ask.script, -1712)),
            false => account(ask),
        }
    });
    let deps = deps_of(mac.clone());
    assert!(read(&deps).await.is_busy);
    *mac.access.lock().unwrap() = MacAccess::Closed;
    let list = read(&deps).await;
    assert_eq!(list.failed_accounts[0].kind, "mac_closed");
    *mac.access.lock().unwrap() = MacAccess::Ready;
    let list = read(&deps).await;
    assert!(!list.is_busy && !list.items.is_empty());
    assert_eq!(mac.count(MacScript::Alive), 0);
}

#[tokio::test]
async fn a_sent_folder_that_never_answers_does_not_keep_the_inbox_away() {
    let mac = timed(|ask| match ask.script {
        MacScript::Newest if ask.args[2] == "Sent" => Err(fault_of(ask.script, -1712)),
        _ => account(ask),
    });
    let deps = deps_of(mac.clone());
    let mut list = read(&deps).await;
    assert_eq!(list.items.len(), 12);
    for _ in 0..10 {
        mac.pass(Duration::from_millis(list.wait_ms));
        list = read(&deps).await;
        if !list.is_partial {
            break;
        }
    }
    assert_eq!(list.items.len(), IN_BOX as usize);
    assert_eq!(list.sent_missing, [mac_account("").id]);
    let sent = mac.asked.lock().unwrap();
    let sent = sent
        .iter()
        .filter(|(script, args)| *script == MacScript::Newest && args[2] == "Sent");
    assert_eq!(sent.count(), 1);
}

fn mails_of(mac: &FakeMail) -> Vec<usize> {
    let asked = mac.asked.lock().unwrap();
    asked
        .iter()
        .filter(|(script, _)| *script == MacScript::Mails)
        .map(|(_, args)| args.len() - 5)
        .collect()
}

#[tokio::test]
async fn a_slow_mail_brings_a_rest_and_one_mail_at_a_time() {
    let count = AtomicUsize::new(0);
    let mac = timed(move |ask| {
        let is_first = ask.script == MacScript::Mails && count.fetch_add(1, Ordering::SeqCst) == 0;
        let uid = ask.args.get(5).map(String::as_str).unwrap_or_default();
        match is_first {
            true => Ok(joined(ask, &[&[uid, "source", LEASE], &["slow"]])),
            false => account(ask),
        }
    });
    let deps = deps_of(mac.clone());
    let list = read(&deps).await;
    assert_eq!((list.items.len(), list.wait_ms), (1, 10_000));
    assert!(list.is_partial && !list.is_busy);
    read(&deps).await;
    assert_eq!(mails_of(&mac), [12]);
    mac.pass(Duration::from_secs(10));
    let list = read(&deps).await;
    assert_eq!(mails_of(&mac)[..5], [12, 1, 2, 4, 8]);
    assert_eq!(list.items.len(), IN_BOX as usize);
}

#[tokio::test]
async fn a_mail_that_never_comes_is_left_for_later_and_the_others_come() {
    let mac = timed(|ask| {
        let has_late = ask.script == MacScript::Mails && ask.args[5..].contains(&"40".to_string());
        match has_late {
            true => Ok(joined(ask, &[&["40", "late"]])),
            false => account(ask),
        }
    });
    let deps = deps_of(mac.clone());
    let list = read(&deps).await;
    assert!(list.is_busy && list.failed_accounts.is_empty());
    assert_eq!(list.wait_ms, 30_000);
    mac.pass(Duration::from_secs(30));
    let list = read(&deps).await;
    assert!(!list.is_partial && !list.is_busy);
    assert_eq!((list.items.len(), list.missed), (IN_BOX as usize - 1, 1));
    let asked = mac.count(MacScript::Mails);
    read(&deps).await;
    assert_eq!(mac.count(MacScript::Mails), asked);
}

#[tokio::test]
async fn an_inbox_that_never_lists_ends_in_a_failure_that_can_be_retried() {
    let is_small = Arc::new(AtomicBool::new(false));
    let small = is_small.clone();
    let mac = timed(move |ask| match ask.script {
        MacScript::Newest if !small.load(Ordering::SeqCst) => Err(fault_of(ask.script, -1712)),
        _ => account(ask),
    });
    let deps = deps_of(mac.clone());
    for _ in 0..2 {
        let list = read(&deps).await;
        assert!(list.is_busy && list.failed_accounts.is_empty());
        assert!(read(&deps).await.failed_accounts.is_empty());
        mac.pass(Duration::from_millis(list.wait_ms));
    }
    let list = read(&deps).await;
    assert_eq!(list.failed_accounts[0].kind, "timeout");
    assert!(!list.is_busy && !list.is_partial);
    assert_eq!((list.wait_ms, mac.count(MacScript::Newest)), (0, 3));

    is_small.store(true, Ordering::SeqCst);
    mac.pass(Duration::from_secs(300));
    let list = read(&deps).await;
    assert!(list.failed_accounts.is_empty() && !list.items.is_empty());
}

#[tokio::test]
async fn a_sent_folder_that_never_answers_does_not_stop_the_news_of_the_inbox() {
    let arrived = Arc::new(AtomicUsize::new(1));
    let total = arrived.clone();
    let mac = timed(move |ask| match ask.script {
        MacScript::Newest if ask.args[2] == "Sent" => Err(fault_of(ask.script, -1712)),
        MacScript::Newest => Ok(total.load(Ordering::SeqCst).to_string()),
        _ => account(ask),
    });
    let deps = deps_of(mac.clone());
    let robin = mac_account("robin@acme.example");
    let mut seen = News::default();
    assert!(!seen.follow(newest_of(&deps, &robin).await.unwrap().unwrap()));
    for count in 2..=4 {
        mac.pass(Duration::from_secs(60));
        arrived.store(count, Ordering::SeqCst);
        assert!(seen.follow(newest_of(&deps, &robin).await.unwrap().unwrap()));
    }
    let asked = mac.asked.lock().unwrap();
    let sent = asked
        .iter()
        .filter(|(script, args)| *script == MacScript::Newest && args[2] == "Sent");
    assert_eq!(sent.count(), 1);
}
