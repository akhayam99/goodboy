use std::collections::VecDeque;
use std::time::Duration;

use super::accounts::mac_accounts_with;
use super::bridge::{fault_of, MacAccess, MacAsk, MacScript};
use super::read::{next_batch, receiver_of, Row};
use super::test_support::{deps_of, joined, mac_account, FakeMail};
use crate::mail::draft::put_draft_with;
use crate::mail::error::MailError;
use crate::mail::list::list_with;
use crate::mail::text::text_with;
use crate::mail::wire::{MailBoxName, MailDraftRequest, MailListRequest};

mod busy;
mod fetching;
mod filling;
mod folders;
mod refreshing;
mod resilience;

const FIRST: &str = "From: Mara Lin <mara@harborline.example>\nTo: robin@acme.example\nSubject: Sign the lease\nMessage-ID: <one@harborline.example>\nContent-Type: text/plain\n\nCan you sign by Friday?\n";
const SENT: &str = "From: robin@acme.example\nTo: mara@harborline.example\nSubject: Re: Sign the lease\nMessage-ID: <two@acme.example>\n\nYes.\n";
fn mailbox(ask: &MacAsk) -> Result<String, MailError> {
    let is_inbox = ask.args.get(2).is_some_and(|name| name == "INBOX");
    Ok(match ask.script {
        MacScript::Alive => "2".to_string(),
        MacScript::Accounts => joined(
            ask,
            &[
                &["AAAA-1", "robin@acme.example", "imap.gmail.com"],
                &["BBBB-2", "Robin@Acme.example", "imap.acme.example"],
                &["CCCC-3", "robin@northwind.example", "missing value"],
                &["DDDD-4", "not an address", "imap.acme.example"],
            ],
        ),
        MacScript::Boxes => joined(
            ask,
            &[
                &["box", "INBOX"],
                &["box", "[Gmail]", "Sent Mail"],
                &["box", "Notes"],
            ],
        ),
        MacScript::Fetch => "asked".to_string(),
        MacScript::Newest if is_inbox => joined(
            ask,
            &[
                &["3"],
                &["11", "2026-12-26T09:00:00", "900"],
                &["12", "2026-12-26T10:00:00", "4200000"],
                &["9", "2020-01-01T10:00:00", "900"],
            ],
        ),
        MacScript::Newest => joined(ask, &[&["1"], &["21", "2026-12-26T11:00:00", "500"]]),
        MacScript::Mails if is_inbox => joined(
            ask,
            &[
                &["11", "source", FIRST],
                &[
                    "12",
                    "heavy",
                    "From: files@acme.example\nSubject: Photos",
                    "",
                    "roof.jpg",
                ],
                &["99", "source", FIRST],
            ],
        ),
        MacScript::Mails => joined(ask, &[&["21", "source", SENT]]),
        MacScript::Open => joined(ask, &[&["21", "source", SENT]]),
        MacScript::Draft => "saved".to_string(),
    })
}

fn request() -> MailListRequest {
    MailListRequest {
        accounts: vec![mac_account("robin@acme.example")],
        since: 1_750_000_000_000,
        can_open_mail: true,
        is_fresh: false,
        is_pressed: false,
    }
}

#[tokio::test]
async fn the_accounts_of_mail_come_once_each_and_mail_is_opened_when_closed() {
    let mac = FakeMail::new(MacAccess::Closed, Box::new(mailbox));
    let found = mac_accounts_with(&deps_of(mac.clone())).await.unwrap();
    let names: Vec<(&str, &str)> = found
        .iter()
        .map(|account| (account.address.as_str(), account.host.as_str()))
        .collect();
    assert_eq!(
        names,
        [
            ("robin@acme.example", "imap.gmail.com"),
            ("robin@northwind.example", "")
        ]
    );
    assert_eq!(*mac.wakes.lock().unwrap(), 1);
}

#[tokio::test]
async fn a_refused_permission_asks_mail_nothing() {
    let mac = FakeMail::new(MacAccess::Denied, Box::new(mailbox));
    let failed = mac_accounts_with(&deps_of(mac.clone())).await.unwrap_err();
    assert_eq!(failed.kind(), "mac_denied");
    let list = list_with(request(), &deps_of(mac.clone())).await;
    assert_eq!(list.failed_accounts[0].kind, "mac_denied");
    assert!(mac.asked.lock().unwrap().is_empty());
}

#[tokio::test]
async fn both_boxes_are_read_and_a_second_look_asks_only_what_is_new() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(mailbox));
    let deps = deps_of(mac.clone());
    let list = list_with(request(), &deps).await;
    assert!(list.failed_accounts.is_empty());
    assert!(!list.is_partial && !list.is_cut);
    let subjects: Vec<&str> = list
        .items
        .iter()
        .map(|mail| mail.subject.as_str())
        .collect();
    assert_eq!(subjects, ["Re: Sign the lease", "Photos", "Sign the lease"]);
    assert_eq!(list.items[2].id, "one@harborline.example");
    assert_eq!(list.items[2].text, "Can you sign by Friday?");
    assert!(list.items[1].text.is_empty() && list.items[1].is_text_cut);
    assert_eq!(list.items[1].attachments[0].name, "roof.jpg");
    let asked = mac.count(MacScript::Mails);
    list_with(request(), &deps).await;
    assert_eq!(mac.count(MacScript::Mails), asked);
}

#[tokio::test]
async fn a_few_missed_mails_are_counted_and_do_not_fail_the_rest() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| match ask.script {
            MacScript::Mails if ask.args[2] == "INBOX" => {
                Ok(joined(ask, &[&["11", "missed"], &["12", "missed"]]))
            }
            _ => mailbox(ask),
        }),
    );
    let deps = deps_of(mac.clone());
    for _ in 0..6 {
        let list = list_with(request(), &deps).await;
        assert!(list.failed_accounts.is_empty() && !list.is_partial);
        assert_eq!((list.items.len(), list.missed), (1, 2));
    }
    let sent = 1;
    let quick_tries = 3;
    let batches = 2;
    assert_eq!(mac.count(MacScript::Mails), sent + quick_tries * batches);
}

fn big_box(ask: &MacAsk) -> Result<String, MailError> {
    let is_inbox = ask.args.get(2).is_some_and(|name| name == "INBOX");
    let mark = ask.args[0].clone();
    let rows = |rows: Vec<String>| rows.join(&format!("{mark}r"));
    let field = format!("{mark}f");
    Ok(match ask.script {
        MacScript::Newest if is_inbox => {
            let mut lines = vec!["6000".to_string()];
            lines.extend((0..500).map(|index| {
                let minute = index % 60;
                let hour = index / 60;
                format!(
                    "{}{field}2026-12-26T{hour:02}:{minute:02}:00{field}30000",
                    9_000 - index
                )
            }));
            rows(lines)
        }
        MacScript::Newest => "0".to_string(),
        MacScript::Mails => rows(
            ask.args[5..]
                .iter()
                .take(20)
                .map(|uid| match uid.as_str() {
                    "8900" => format!("{uid}{field}missed"),
                    _ => format!("{uid}{field}source{field}Message-ID: <{uid}@acme.example>\n\nHi"),
                })
                .collect(),
        ),
        _ => return mailbox(ask),
    })
}

#[tokio::test]
async fn a_box_of_thousands_gives_its_newest_five_hundred_and_says_it_is_cut() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(big_box));
    let deps = deps_of(mac.clone());
    let mut reads = 0;
    let list = loop {
        let list = list_with(request(), &deps).await;
        reads += 1;
        assert!(reads < 10, "a read never ends");
        if !list.is_partial {
            break list;
        }
    };
    assert!(list.is_cut && list.failed_accounts.is_empty());
    assert_eq!((list.items.len(), list.missed), (499, 1));
    assert!(list.items.iter().all(|mail| mail.uid != 8_900));
}

#[test]
fn a_batch_ends_by_weight_and_a_huge_mail_goes_alone() {
    let row = |uid: u32, size: u64| Row { uid, at: 0, size };
    let rows = [
        row(1, 900_000),
        row(2, 900_000),
        row(3, 900_000),
        row(4, 9_000_000),
        row(5, 10),
    ];
    let shape = |rows: Vec<Row>, most: usize| {
        let mut rows = VecDeque::from(rows);
        let mut shape: Vec<Vec<u32>> = Vec::new();
        while !rows.is_empty() {
            let batch = next_batch(&mut rows, most);
            shape.push(batch.iter().map(|row| row.uid).collect());
        }
        shape
    };
    assert_eq!(
        shape(rows.to_vec(), 25),
        [vec![1, 2], vec![3], vec![4], vec![5]]
    );
    let many: Vec<Row> = (0..5).map(|uid| row(uid, 1)).collect();
    assert_eq!(shape(many, 2), [vec![0, 1], vec![2, 3], vec![4]]);
}

#[tokio::test]
async fn a_count_without_its_mails_is_a_failure_and_never_an_empty_inbox() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| match ask.script {
            MacScript::Newest => Ok("250".to_string()),
            _ => mailbox(ask),
        }),
    );
    let list = list_with(request(), &deps_of(mac)).await;
    assert_eq!(list.failed_accounts[0].kind, "mac_loading");
}

#[tokio::test]
async fn the_whole_text_is_read_from_the_box_it_sits_in() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(mailbox));
    let deps = deps_of(mac.clone());
    let account = mac_account("robin@acme.example");
    let text = text_with(&account, MailBoxName::Sent, 21, &deps).await;
    assert_eq!(text.unwrap().text.text, "Yes.");
    let asked = mac.asked.lock().unwrap();
    let (_, args) = asked.last().unwrap();
    assert_eq!(args[2], "[Gmail]/Sent Mail");
}

fn answer(to: &str) -> MailDraftRequest {
    MailDraftRequest {
        account: mac_account("robin@acme.example"),
        to: to.to_string(),
        subject: "Re: Sign the lease".to_string(),
        text: "Signed.\r\nThanks".to_string(),
        in_reply_to: Some("one@harborline.example".to_string()),
        in_reply_to_uid: Some(11),
        refs: Vec::new(),
    }
}

#[tokio::test]
async fn a_draft_answers_the_mail_it_was_written_for() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(mailbox));
    let deps = deps_of(mac.clone());
    put_draft_with(answer("mara@harborline.example"), &deps)
        .await
        .unwrap();
    let asked = mac.asked.lock().unwrap().clone();
    let (script, args) = asked.last().unwrap();
    assert_eq!(*script, MacScript::Draft);
    assert_eq!(
        args[1..],
        [
            "AAAA-1",
            "INBOX",
            "11",
            "mara@harborline.example",
            "robin@acme.example",
            "Re: Sign the lease",
            "Signed.\nThanks",
            "one@harborline.example"
        ]
    );
}

#[tokio::test]
async fn a_reply_to_a_mail_without_an_id_names_its_place_in_mail() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(mailbox));
    let mut reply = answer("mara@harborline.example");
    reply.in_reply_to = Some("uid:inbox:41".to_string());
    reply.in_reply_to_uid = Some(41);
    put_draft_with(reply, &deps_of(mac.clone())).await.unwrap();
    let asked = mac.asked.lock().unwrap();
    let (_, args) = asked.last().unwrap();
    assert_eq!((args[3].as_str(), args[8].as_str()), ("41", "uid:inbox:41"));
}

#[tokio::test]
async fn a_reply_without_a_place_in_mail_is_not_saved_on_its_own() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(mailbox));
    let mut reply = answer("mara@harborline.example");
    reply.in_reply_to_uid = None;
    let failed = put_draft_with(reply, &deps_of(mac.clone())).await;
    assert_eq!(failed.unwrap_err().kind(), "mac_mail");
    assert!(mac.asked.lock().unwrap().is_empty());

    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| match ask.script {
            MacScript::Draft => Err(fault_of(ask.script, -1728)),
            _ => mailbox(ask),
        }),
    );
    let mut reply = answer("mara@harborline.example");
    reply.in_reply_to = Some("uid:inbox:41".to_string());
    let failed = put_draft_with(reply, &deps_of(mac)).await.unwrap_err();
    assert_eq!(failed.kind(), "mac_mail");
}

#[tokio::test]
async fn a_draft_with_two_recipients_in_one_field_never_reaches_mail() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(mailbox));
    let refused = put_draft_with(
        answer("mara@harborline.example, eve@cascadia.example"),
        &deps_of(mac.clone()),
    )
    .await;
    assert!(matches!(refused, Err(MailError::Refused(_))));
    assert!(mac.asked.lock().unwrap().is_empty());
}

#[tokio::test]
async fn a_reply_whose_mail_is_gone_is_not_saved_on_its_own() {
    for (said, kind) in [
        ("gone", "mac_mail"),
        ("other", "mac_mail"),
        ("", "mac_mail"),
    ] {
        let mac = FakeMail::new(
            MacAccess::Ready,
            Box::new(move |ask| match ask.script {
                MacScript::Draft => Ok(said.to_string()),
                _ => mailbox(ask),
            }),
        );
        let failed = put_draft_with(answer("mara@harborline.example"), &deps_of(mac.clone())).await;
        assert_eq!(failed.unwrap_err().kind(), kind, "{said}");
        let asked = mac.asked.lock().unwrap();
        let (_, args) = asked.last().unwrap();
        assert_eq!(
            (args[3].as_str(), args[8].as_str()),
            ("11", "one@harborline.example")
        );
    }
}

#[tokio::test]
async fn only_the_button_makes_macos_ask() {
    let mac = FakeMail::new(MacAccess::Unasked, Box::new(mailbox));
    let deps = deps_of(mac.clone());
    let list = list_with(request(), &deps).await;
    assert_eq!(list.failed_accounts[0].kind, "mac_denied");
    let draft = put_draft_with(answer("mara@harborline.example"), &deps).await;
    assert_eq!(draft.unwrap_err().kind(), "mac_denied");
    assert!(mac.asked.lock().unwrap().is_empty());
    assert_eq!(mac_accounts_with(&deps).await.unwrap().len(), 2);
}

#[tokio::test]
async fn a_forged_report_is_not_believed_when_the_server_is_unknown() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| {
            match ask.script {
            MacScript::Mails => Ok(joined(
                ask,
                &[&[
                    "11",
                    "source",
                    "Authentication-Results: mail.invalid; dmarc=pass header.from=harborline.example\nFrom: mara@harborline.example\nSubject: Pay now\n\nHello",
                ]],
            )),
            _ => mailbox(ask),
        }
        }),
    );
    let mut asked = request();
    asked.accounts[0].host = String::new();
    let list = list_with(asked, &deps_of(mac)).await;
    let mail = list.items.iter().find(|mail| mail.uid == 11).unwrap();
    assert!(!mail.is_verified && !mail.is_reported && mail.signed_by.is_none());
}

#[tokio::test]
async fn nothing_is_read_while_agents_could_use_mail_too() {
    let mac = FakeMail::new(MacAccess::Exposed, Box::new(mailbox));
    let deps = deps_of(mac.clone());
    let accounts = mac_accounts_with(&deps).await.unwrap_err();
    assert_eq!(accounts.kind(), "mac_exposed");
    let list = list_with(request(), &deps).await;
    assert_eq!(list.failed_accounts[0].kind, "mac_exposed");
    let draft = put_draft_with(answer("mara@harborline.example"), &deps).await;
    assert_eq!(draft.unwrap_err().kind(), "mac_exposed");
    assert!(mac.asked.lock().unwrap().is_empty());
}

#[test]
fn a_fault_of_mail_says_what_happened() {
    for (script, number, kind) in [
        (MacScript::Newest, -1743, "mac_denied"),
        (MacScript::Newest, -600, "mac_closed"),
        (MacScript::Newest, -1712, "timeout"),
        (MacScript::Boxes, -1728, "mac_gone"),
        (MacScript::Newest, -1728, "mac_folder"),
        (MacScript::Newest, -1719, "mac_loading"),
        (MacScript::Newest, -1, "mac_mail"),
    ] {
        assert_eq!(fault_of(script, number).kind(), kind, "{number}");
    }
    let refused = fault_of(MacScript::Newest, -10_000).to_string();
    assert!(!refused.contains("didn't answer"));
}

#[test]
fn an_unknown_server_vouches_for_nobody() {
    assert_eq!(receiver_of(""), "");
    assert_eq!(receiver_of("p42-imap.mail.me.com"), "imap.mail.me.com");
    assert_eq!(receiver_of("imap.gmail.com"), "imap.gmail.com");
}

#[test]
fn reading_waits_less_than_the_person_who_answers_macos() {
    assert!(Duration::from_secs(60) >= crate::mail::account::Limits::default().mac_account);
}
