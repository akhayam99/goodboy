use std::sync::Arc;
use std::time::{Duration, Instant};

use super::fake_server::*;
use crate::mail::account::Deps;
use crate::mail::connect::forget_with;
use crate::mail::list::list_with;
use crate::mail::wire::{MailAccount, MailList, MailListRequest};

async fn listed(account: &MailAccount, deps: &Deps) -> MailList {
    let request = MailListRequest {
        accounts: vec![account.clone()],
        since: 0,
        can_open_mail: true,
        is_fresh: true,
        is_pressed: false,
    };
    list_with(request, deps).await
}

struct Moved<'a> {
    server: &'a FakeServer,
    from: &'a Deps,
}

fn moved(params: Moved<'_>) -> Deps {
    let (mut deps, _) = params.server.deps();
    deps.vault = params.from.vault.clone();
    deps.cache = params.from.cache.clone();
    deps
}

fn inbox_of(uids: std::ops::RangeInclusive<u32>) -> Script {
    Script {
        boxes: vec![(INBOX, "")],
        inbox: uids.map(|uid| plain_mail(uid, "n", "body")).collect(),
        ..Script::default()
    }
}

fn uids(list: &MailList) -> Vec<u32> {
    let mut found: Vec<u32> = list.items.iter().map(|mail| mail.uid).collect();
    found.sort_unstable();
    found
}

fn fetched(server: &FakeServer) -> Vec<String> {
    server
        .commands()
        .into_iter()
        .filter(|command| command.starts_with("UID FETCH"))
        .collect()
}

fn logins(server: &FakeServer) -> usize {
    server
        .commands()
        .iter()
        .filter(|command| command.starts_with("LOGIN"))
        .count()
}

#[tokio::test]
async fn a_second_read_fetches_only_the_new_mail_and_drops_the_gone_one() {
    let first = FakeServer::start(inbox_of(1..=3)).await;
    let (deps, _) = first.deps();
    let account = connected(&deps).await;
    assert_eq!(uids(&listed(&account, &deps).await), vec![1, 2, 3]);
    let second = FakeServer::start(inbox_of(2..=4)).await;
    let deps = moved(Moved {
        server: &second,
        from: &deps,
    });
    let list = listed(&account, &deps).await;
    assert_eq!(uids(&list), vec![2, 3, 4]);
    assert!(!list.is_partial && !list.is_cut);
    let asked = fetched(&second);
    assert_eq!(asked.len(), 2, "{asked:?}");
    assert!(asked
        .iter()
        .all(|command| command.starts_with("UID FETCH 4 (")));
}

#[tokio::test]
async fn a_new_uidvalidity_throws_the_cache_away() {
    let first = FakeServer::start(inbox_of(1..=3)).await;
    let (deps, _) = first.deps();
    let account = connected(&deps).await;
    listed(&account, &deps).await;
    let second = FakeServer::start(Script {
        validity: 2,
        ..inbox_of(1..=3)
    })
    .await;
    let deps = moved(Moved {
        server: &second,
        from: &deps,
    });
    assert_eq!(uids(&listed(&account, &deps).await), vec![1, 2, 3]);
    assert!(fetched(&second)[0].starts_with("UID FETCH 3,2,1 ("));
}

#[tokio::test]
async fn forgetting_an_account_throws_its_cache_away() {
    let server = FakeServer::start(inbox_of(1..=2)).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    listed(&account, &deps).await;
    forget_with(&account.id, &deps).await.unwrap();
    let list = listed(&account, &deps).await;
    assert!(list.items.is_empty());
    assert_eq!(list.failed_accounts[0].kind, "keychain");
}

#[tokio::test]
async fn a_slow_read_answers_in_slices_newest_first_and_the_next_one_goes_on() {
    let server = FakeServer::start(inbox_of(1..=250)).await;
    let (mut deps, _) = server.deps();
    let account = connected(&deps).await;
    deps.limits.slice = Duration::ZERO;
    let first = listed(&account, &deps).await;
    assert!(first.is_partial && first.failed_accounts.is_empty());
    assert_eq!(uids(&first), (151..=250).collect::<Vec<_>>());
    let second = listed(&account, &deps).await;
    assert!(second.is_partial);
    assert_eq!(uids(&second), (51..=250).collect::<Vec<_>>());
    let third = listed(&account, &deps).await;
    assert!(!third.is_partial);
    assert_eq!(third.items.len(), 250);
}

#[tokio::test]
async fn a_read_out_of_time_keeps_what_came_and_fails_only_when_nothing_did() {
    let slow = FakeServer::start(Script {
        fault: Some(Fault::SilenceOnUid(150)),
        ..inbox_of(1..=250)
    })
    .await;
    let (mut deps, _) = slow.deps();
    let account = connected(&deps).await;
    deps.limits.step = Duration::from_secs(60);
    deps.limits.account = Duration::from_secs(4);
    let first = listed(&account, &deps).await;
    assert!(first.failed_accounts.is_empty() && first.is_partial);
    assert_eq!(uids(&first), (151..=250).collect::<Vec<_>>());
    let silent = FakeServer::start(Script {
        fault: Some(Fault::Silence("UID SEARCH")),
        ..inbox_of(1..=250)
    })
    .await;
    let mut deps = moved(Moved {
        server: &silent,
        from: &deps,
    });
    deps.limits.account = Duration::from_millis(300);
    let second = listed(&account, &deps).await;
    assert_eq!(second.failed_accounts[0].kind, "timeout");
    assert!(!second.is_partial);
    assert_eq!(uids(&second), uids(&first));
}

#[tokio::test]
async fn one_oversize_refused_or_broken_mail_costs_only_itself() {
    let mut huge = inbox_of(1..=4);
    huge.inbox[1].header = format!(
        "Subject: big\r\nX-Pad: {}\r\n\r\n",
        "x".repeat(3 * 1024 * 1024)
    );
    let refused = Script {
        fault: Some(Fault::RefuseUid(2)),
        ..inbox_of(1..=4)
    };
    let broken = Script {
        fault: Some(Fault::HangUpOnUid(2)),
        ..inbox_of(1..=4)
    };
    for script in [huge, refused, broken] {
        let server = FakeServer::start(script).await;
        let (deps, _) = server.deps();
        let account = connected(&deps).await;
        let list = listed(&account, &deps).await;
        assert!(list.failed_accounts.is_empty());
        assert_eq!(uids(&list), vec![1, 3, 4]);
        assert!(!list.is_partial);
        assert_eq!(list.missed, 0);
    }
}

#[tokio::test]
async fn a_text_the_server_will_not_give_leaves_the_mail_with_no_text() {
    let mut script = inbox_of(1..=2);
    script.inbox[0].parts = Vec::new();
    let server = FakeServer::start(script).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let list = listed(&account, &deps).await;
    assert_eq!(uids(&list), vec![1, 2]);
    let lost = list.items.iter().find(|mail| mail.uid == 1).unwrap();
    assert!(lost.text.is_empty() && lost.is_text_cut);
}

#[tokio::test]
async fn two_callers_for_one_account_share_one_read() {
    let server = FakeServer::start(Script {
        delay: Duration::from_millis(20),
        ..inbox_of(1..=3)
    })
    .await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let before = logins(&server);
    let (left, right) = tokio::join!(listed(&account, &deps), listed(&account, &deps));
    assert_eq!(uids(&left), vec![1, 2, 3]);
    assert_eq!(uids(&right), vec![1, 2, 3]);
    assert_eq!(logins(&server) - before, 1);
}

#[tokio::test]
async fn a_cancelled_read_leaves_no_lock() {
    let server = FakeServer::start(Script {
        fault: Some(Fault::Silence("UID SEARCH")),
        ..inbox_of(1..=3)
    })
    .await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let cancelled = tokio::time::timeout(Duration::from_millis(100), listed(&account, &deps)).await;
    assert!(cancelled.is_err());
    let healthy = FakeServer::start(inbox_of(1..=3)).await;
    let deps = moved(Moved {
        server: &healthy,
        from: &deps,
    });
    assert_eq!(uids(&listed(&account, &deps).await), vec![1, 2, 3]);
}

#[tokio::test]
async fn a_box_past_its_count_or_byte_cap_says_it_was_cut() {
    let server = FakeServer::start(inbox_of(1..=501)).await;
    let (mut deps, _) = server.deps();
    deps.limits.account = Duration::from_secs(20);
    let account = connected(&deps).await;
    let list = listed(&account, &deps).await;
    assert_eq!(list.items.len(), 500);
    assert!(list.is_cut);
    let server = FakeServer::start(inbox_of(1..=40)).await;
    let (mut deps, _) = server.deps();
    deps.limits.cache_bytes = 4 * 1024;
    let account = connected(&deps).await;
    let list = listed(&account, &deps).await;
    assert!(list.is_cut && !list.is_partial);
    assert!(!list.items.is_empty() && list.items.len() < 40);
    assert_eq!(uids(&list).last(), Some(&40));
    assert_eq!(uids(&listed(&account, &deps).await), uids(&list));
}

#[tokio::test]
#[ignore = "a measure to run by hand"]
async fn measure_a_thousand_mails_fifty_milliseconds_away() {
    let body = "A line of an ordinary mail about payments-api.\r\n".repeat(80);
    let mails = |first: u32| -> Vec<FakeMail> {
        (first..first + 500)
            .map(|uid| plain_mail(uid, "n", &body))
            .collect()
    };
    let server = FakeServer::start(Script {
        delay: Duration::from_millis(50),
        inbox: mails(1),
        sent: mails(1),
        ..Script::default()
    })
    .await;
    let (mut deps, _) = server.deps();
    deps.limits = crate::mail::account::Limits::default();
    let account = connected(&deps).await;
    deps.cache = Arc::default();
    let slice = deps.limits.slice;
    deps.limits.slice = Duration::ZERO;
    let started = Instant::now();
    let first = listed(&account, &deps).await;
    eprintln!(
        "first chunk: {} mails after {:?}",
        first.items.len(),
        started.elapsed()
    );
    deps.limits.slice = slice;
    deps.cache = Arc::default();
    let started = Instant::now();
    let mut reads = 0;
    loop {
        let list = listed(&account, &deps).await;
        reads += 1;
        eprintln!(
            "read {reads}: {} mails after {:?}",
            list.items.len(),
            started.elapsed()
        );
        assert!(list.failed_accounts.is_empty());
        if !list.is_partial {
            break;
        }
    }
    let again = Instant::now();
    listed(&account, &deps).await;
    eprintln!("a read with nothing new: {:?}", again.elapsed());
}

#[tokio::test]
async fn a_mailbox_that_gives_no_mail_fails_at_every_quiet_read() {
    let server = FakeServer::start(Script {
        fault: Some(Fault::RefuseUid(1)),
        ..inbox_of(1..=1)
    })
    .await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    for read in 1..=4 {
        let request = MailListRequest {
            accounts: vec![account.clone()],
            since: 0,
            can_open_mail: false,
            is_fresh: true,
            is_pressed: false,
        };
        let list = list_with(request, &deps).await;
        assert!(list.items.is_empty());
        assert_eq!(list.failed_accounts.len(), 1, "read {read}");
    }
}
