use std::time::Duration;

use super::accounts::mac_accounts_with;
use super::boxes::pick;
use super::bridge::{fault_of, MacAccess, MacAsk, MacScript};
use super::read::receiver_of;
use super::test_support::{deps_of, joined, mac_account, FakeMail};
use crate::mail::draft::put_draft_with;
use crate::mail::error::MailError;
use crate::mail::list::list_with;
use crate::mail::text::text_with;
use crate::mail::wire::{MailBoxName, MailDraftRequest, MailListRequest};

const FIRST: &str = "From: Mara Lin <mara@harborline.example>\nTo: robin@acme.example\nSubject: Sign the lease\nMessage-ID: <one@harborline.example>\nContent-Type: text/plain\n\nCan you sign by Friday?\n";
const SENT: &str = "From: robin@acme.example\nTo: mara@harborline.example\nSubject: Re: Sign the lease\nMessage-ID: <two@acme.example>\n\nYes.\n";
const ALL: [MacScript; 5] = [
    MacScript::Accounts,
    MacScript::Boxes,
    MacScript::Newest,
    MacScript::Mails,
    MacScript::Draft,
];

fn mailbox(ask: &MacAsk) -> Result<String, MailError> {
    let is_inbox = ask.args.get(2).is_some_and(|name| name == "INBOX");
    Ok(match ask.script {
        MacScript::Accounts => joined(
            ask,
            &[
                &["AAAA-1", "robin@acme.example", "imap.gmail.com"],
                &["BBBB-2", "Robin@Acme.example", "imap.acme.example"],
                &["CCCC-3", "robin@northwind.example", "missing value"],
                &["DDDD-4", "not an address", "imap.acme.example"],
            ],
        ),
        MacScript::Boxes => joined(ask, &[&["INBOX"], &["[Gmail]/Sent Mail"], &["Notes"]]),
        MacScript::Newest if is_inbox => joined(
            ask,
            &[
                &["3"],
                &["11", "2026-12-26T09:00:00"],
                &["12", "2026-12-26T10:00:00"],
                &["9", "2020-01-01T10:00:00"],
            ],
        ),
        MacScript::Newest => joined(ask, &[&["1"], &["21", "2026-12-26T11:00:00"]]),
        MacScript::Mails if is_inbox => joined(
            ask,
            &[
                &["11", "source", FIRST],
                &[
                    "12",
                    "parts",
                    "From: files@acme.example\nSubject: Photos",
                    "See the files",
                    "roof.jpg",
                ],
                &["99", "source", FIRST],
            ],
        ),
        MacScript::Mails => joined(ask, &[&["21", "source", SENT]]),
        MacScript::Draft => "saved".to_string(),
    })
}

fn request() -> MailListRequest {
    MailListRequest {
        accounts: vec![mac_account("robin@acme.example")],
        since: 1_750_000_000_000,
    }
}

#[test]
fn no_script_can_send_move_flag_or_remove_a_mail() {
    let never = [
        "send",
        "delete",
        "move",
        "duplicate",
        "bounce",
        "redirect",
        "forward",
        "quit",
        "synchronize",
        "import",
        "shell",
    ];
    for script in ALL {
        let words: Vec<String> = script
            .text()
            .split(|character: char| !character.is_alphanumeric())
            .map(str::to_lowercase)
            .collect();
        for word in never {
            assert!(
                !words.iter().any(|found| found == word),
                "{script:?} {word}"
            );
        }
        for state in [
            "read status of",
            "flagged status",
            "junk mail status",
            "deleted status",
        ] {
            assert!(!script.text().contains(state), "{script:?} {state}");
        }
        let writes = ["make new", "save ", "set subject", "set content", "reply m"];
        let is_writing = writes.iter().any(|verb| script.text().contains(verb));
        assert_eq!(is_writing, script == MacScript::Draft, "{script:?}");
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
    assert_eq!(list.items[1].text, "See the files");
    assert_eq!(list.items[1].attachments[0].name, "roof.jpg");
    let asked = mac.count(MacScript::Mails);
    list_with(request(), &deps).await;
    assert_eq!(mac.count(MacScript::Mails), asked);
}

#[tokio::test]
async fn a_mail_that_never_answers_is_tried_twice_and_the_rest_stays() {
    let mac = FakeMail::new(
        MacAccess::Ready,
        Box::new(|ask| match ask.script {
            MacScript::Mails => Ok(String::new()),
            _ => mailbox(ask),
        }),
    );
    let deps = deps_of(mac.clone());
    for _ in 0..4 {
        let list = list_with(request(), &deps).await;
        assert!(list.items.is_empty() && list.failed_accounts.is_empty());
    }
    assert_eq!(mac.count(MacScript::Mails), 4);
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
    assert_eq!(list.failed_accounts[0].kind, "mac_mail");
}

#[tokio::test]
async fn the_whole_text_is_read_from_the_box_it_sits_in() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(mailbox));
    let deps = deps_of(mac.clone());
    let account = mac_account("robin@acme.example");
    let text = text_with(&account, MailBoxName::Sent, 21, &deps).await;
    assert_eq!(text.unwrap(), "Yes.");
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
        refs: Vec::new(),
    }
}

#[tokio::test]
async fn a_draft_answers_the_mail_it_was_written_for() {
    let mac = FakeMail::new(MacAccess::Ready, Box::new(mailbox));
    let deps = deps_of(mac.clone());
    list_with(request(), &deps).await;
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
            "Signed.\nThanks"
        ]
    );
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

#[test]
fn a_fault_of_mail_says_what_happened() {
    for (stderr, kind) in [
        ("execution error: Not authorized (-1743)", "mac_denied"),
        ("execution error: isn't running (-600)", "mac_mail"),
        ("execution error: AppleEvent timed out (-1712)", "timeout"),
        ("execution error: Can't get account (-1728)", "mac_mail"),
        ("", "mac_mail"),
    ] {
        assert_eq!(fault_of(stderr).kind(), kind, "{stderr}");
    }
}

#[test]
fn a_box_is_found_by_the_last_word_of_its_name() {
    let names: Vec<String> = ["Archive", "Posta in arrivo", "[Gmail]/Sent Mail"]
        .iter()
        .map(ToString::to_string)
        .collect();
    assert_eq!(
        pick(&names, MailBoxName::Inbox).as_deref(),
        Some("Posta in arrivo")
    );
    assert_eq!(
        pick(&names, MailBoxName::Sent).as_deref(),
        Some("[Gmail]/Sent Mail")
    );
    assert_eq!(pick(&names[..1], MailBoxName::Inbox), None);
}

#[test]
fn an_unknown_server_vouches_for_nobody() {
    assert_eq!(receiver_of(""), "mail.invalid");
    assert_eq!(receiver_of("p42-imap.mail.me.com"), "imap.mail.me.com");
    assert_eq!(receiver_of("imap.gmail.com"), "imap.gmail.com");
}

#[test]
fn reading_waits_less_than_the_person_who_answers_macos() {
    assert!(Duration::from_secs(60) >= crate::mail::account::Limits::default().mac_account);
}
