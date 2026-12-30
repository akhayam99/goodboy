use super::fake_server::*;
use crate::mail::connect::{connect_with, forget_with};
use crate::mail::draft::put_draft_with;
use crate::mail::list::list_with;
use crate::mail::text::text_with;
use crate::mail::wire::{MailAccount, MailBoxName, MailDraftRequest, MailList, MailListRequest};

fn mailbox() -> Script {
    Script {
        inbox: vec![
            plain_mail(3, "Verbale", "Ciao Ana, il verbale."),
            plain_mail(9, "Invoice", "Pay at https://pay.northwind.example/1"),
        ],
        sent: vec![plain_mail(4, "Re: Verbale", "Grazie!")],
        ..Script::default()
    }
}

async fn listed(account: &MailAccount, deps: &crate::mail::account::Deps) -> MailList {
    let request = MailListRequest {
        accounts: vec![account.clone()],
        since: 0,
        can_open_mail: true,
        is_fresh: true,
        is_pressed: false,
    };
    list_with(request, deps).await
}

fn failure(list: &MailList) -> (&str, &str) {
    assert!(list.items.is_empty());
    let failed = &list.failed_accounts[0];
    (failed.kind.as_str(), failed.message.as_str())
}

async fn failing_list(fault: Fault) -> MailList {
    let healthy = FakeServer::start(mailbox()).await;
    let (deps, vault) = healthy.deps();
    let account = connected(&deps).await;
    let broken = FakeServer::start(Script {
        fault: Some(fault),
        ..mailbox()
    })
    .await;
    let (mut broken_deps, _) = broken.deps();
    broken_deps.vault = vault;
    listed(&account, &broken_deps).await
}

#[tokio::test]
async fn connecting_signs_in_reads_the_inbox_and_keeps_the_password_out_of_the_account() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, vault) = server.deps();
    let account = connected(&deps).await;
    assert_eq!(account.host, HOST);
    assert_eq!(account.id.len(), 32);
    assert_eq!(
        vault.keys(),
        vec![format!("goodboy.mail.imap.{}", account.id)]
    );
    assert!(!serde_json::to_string(&account).unwrap().contains(PASSWORD));
    assert_eq!(
        server.commands(),
        vec!["CAPABILITY", "LOGIN ? ?", "EXAMINE ?"]
    );
    forget_with(&account.id, &deps).await.unwrap();
    assert!(vault.keys().is_empty());
}

#[tokio::test]
async fn a_refused_sign_in_keeps_nothing_and_names_only_the_host() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, vault) = server.deps();
    let mut request = connect_request();
    request.password = "wrong-secret".to_string();
    let error = connect_with(request, &deps).await.unwrap_err();
    assert_eq!(error.kind(), "sign_in_refused");
    assert_eq!(error.to_string(), format!("{HOST} refused the sign in"));
    assert!(vault.keys().is_empty());
}

#[tokio::test]
async fn a_refusal_names_what_is_off_and_never_repeats_the_server() {
    for (refusal, kind) in [
        (
            "[ALERT] Application-specific password required (Failure)",
            "sign_in_refused",
        ),
        (
            "[AUTHENTICATIONFAILED] Invalid credentials (Failure)",
            "sign_in_refused",
        ),
        (
            "[ALERT] Your account is not enabled for IMAP use. (Failure)",
            "imap_off",
        ),
        (
            "[ALERT] IMAP access is disabled for your domain. (Failure)",
            "org_refused",
        ),
        ("[CONTACTADMIN] ask them", "org_refused"),
    ] {
        let server = FakeServer::start(Script {
            refusal,
            ..Script::default()
        })
        .await;
        let (deps, vault) = server.deps();
        let mut request = connect_request();
        request.password = "wrong-secret".to_string();
        let error = connect_with(request, &deps).await.unwrap_err();
        assert_eq!(error.kind(), kind, "{refusal}");
        assert!(!error.to_string().contains("ALERT"));
        assert!(!error.to_string().contains("wrong-secret"));
        assert!(vault.keys().is_empty());
    }
}

#[tokio::test]
async fn icloud_takes_the_name_before_the_at_when_it_refuses_the_whole_address() {
    let server = FakeServer::start(Script {
        user: "ana",
        ..mailbox()
    })
    .await;
    let (deps, _) = server.deps();
    let mut request = connect_request();
    request.host = "imap.mail.me.com".to_string();
    let account = connect_with(request, &deps).await.unwrap();
    assert_eq!(account.address, ADDRESS);
    assert_eq!(
        server.commands(),
        vec![
            "CAPABILITY",
            "LOGIN ? ?",
            "CAPABILITY",
            "LOGIN ? ?",
            "EXAMINE ?"
        ]
    );
    let list = listed(&account, &deps).await;
    assert!(list.failed_accounts.is_empty());
    assert_eq!(list.items.len(), 3);
}

#[tokio::test]
async fn another_server_never_gets_the_password_a_second_time() {
    let server = FakeServer::start(Script {
        user: "ana",
        ..Script::default()
    })
    .await;
    let (deps, _) = server.deps();
    let error = connect_with(connect_request(), &deps).await.unwrap_err();
    assert_eq!(error.kind(), "sign_in_refused");
    assert_eq!(server.commands(), vec!["CAPABILITY", "LOGIN ? ?"]);
}

#[tokio::test]
async fn a_password_with_a_line_break_never_reaches_the_server() {
    let server = FakeServer::start(Script::default()).await;
    let (deps, vault) = server.deps();
    let mut request = connect_request();
    request.password = "a\r\nA9 LOGOUT".to_string();
    let error = connect_with(request, &deps).await.unwrap_err();
    assert_eq!(error.kind(), "refused");
    assert!(server.commands().is_empty());
    assert!(vault.keys().is_empty());
}

#[tokio::test]
async fn a_server_without_password_sign_in_is_refused() {
    let server = FakeServer::start(Script {
        capabilities: "IMAP4rev1 LOGINDISABLED",
        ..Script::default()
    })
    .await;
    let (deps, _) = server.deps();
    let error = connect_with(connect_request(), &deps).await.unwrap_err();
    assert_eq!(error.kind(), "host_refused");
    assert_eq!(server.commands(), vec!["CAPABILITY"]);
}

#[tokio::test]
async fn a_locked_password_store_fails_the_connect() {
    let server = FakeServer::start(Script::default()).await;
    let (mut deps, _) = server.deps();
    deps.vault = std::sync::Arc::new(crate::mail::vault::test_support::FakeVault {
        is_locked: true,
        ..Default::default()
    });
    let error = connect_with(connect_request(), &deps).await.unwrap_err();
    assert_eq!(error.kind(), "keychain");
}

#[tokio::test]
async fn inbox_and_sent_are_listed_newest_first_from_the_flagged_boxes() {
    let server = FakeServer::start(mailbox()).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let list = listed(&account, &deps).await;
    assert!(list.failed_accounts.is_empty());
    let found: Vec<(MailBoxName, u32, &str)> = list
        .items
        .iter()
        .map(|mail| (mail.mailbox, mail.uid, mail.text.as_str()))
        .collect();
    assert_eq!(
        found,
        vec![
            (
                MailBoxName::Inbox,
                9,
                "Pay at https://pay.northwind.example/1"
            ),
            (MailBoxName::Sent, 4, "Grazie!"),
            (MailBoxName::Inbox, 3, "Ciao Ana, il verbale."),
        ]
    );
    assert_eq!(list.items[0].link_hosts, vec!["pay.northwind.example"]);
    assert_eq!(list.items[0].id, "m9@harborline.example");
    let commands = server.commands();
    assert!(commands.contains(&"UID SEARCH SINCE 1-Jan-1970".to_string()));
    assert!(commands
        .iter()
        .filter(|command| command.starts_with("UID FETCH"))
        .all(|command| command.contains("BODY.PEEK[") && !command.contains(" BODY[")));
}

#[tokio::test]
async fn mails_older_than_since_are_left_out() {
    let server = FakeServer::start(mailbox()).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let request = MailListRequest {
        accounts: vec![account],
        since: 4_000_000_000_000,
        can_open_mail: true,
        is_fresh: true,
        is_pressed: false,
    };
    let list = list_with(request, &deps).await;
    assert!(list.items.is_empty() && list.failed_accounts.is_empty());
}

#[tokio::test]
async fn only_the_newest_five_hundred_are_fetched() {
    let server = FakeServer::start(Script {
        inbox: (1..=620).map(|uid| plain_mail(uid, "n", "x")).collect(),
        ..Script::default()
    })
    .await;
    let (mut deps, _) = server.deps();
    deps.limits.account = std::time::Duration::from_secs(20);
    let account = connected(&deps).await;
    let list = listed(&account, &deps).await;
    assert_eq!(list.items.len(), 500);
    assert_eq!(list.items.iter().map(|mail| mail.uid).min(), Some(121));
}

#[tokio::test]
async fn a_long_body_comes_in_part_and_mail_text_reads_it_whole() {
    let body = "riga lunga\r\n".repeat(30_000);
    let server = FakeServer::start(Script {
        inbox: vec![plain_mail(1, "lungo", &body)],
        ..Script::default()
    })
    .await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let list = listed(&account, &deps).await;
    assert!(list.items[0].is_text_cut);
    assert!(list.items[0].text.len() <= 16 * 1024);
    let whole = text_with(&account, MailBoxName::Inbox, 1, &deps)
        .await
        .unwrap();
    assert_eq!(whole.text.text.len(), 200 * 1024);
    assert!(whole.text.is_text_cut);
    assert_eq!(whole.text.spans, None);
    let gone = text_with(&account, MailBoxName::Inbox, 77, &deps)
        .await
        .unwrap_err();
    assert_eq!(gone.kind(), "failed");
}

#[tokio::test]
async fn the_formatted_part_comes_with_the_press_and_the_list_only_says_it_is_there() {
    let plain = "Your parcel is on its way.";
    let html = "<h1>Your parcel</h1><p>is on <a href=\"https://acme.example/t\">its way</a>.</p>";
    let part = |kind: &str, body: &str| {
        format!(
            "(\"text\" \"{kind}\" (\"charset\" \"utf-8\") NIL NIL \"7bit\" {} 1 NIL NIL NIL NIL)",
            body.len()
        )
    };
    let mail = FakeMail {
        structure: format!(
            "({} {} \"alternative\" NIL NIL NIL)",
            part("plain", plain),
            part("html", html)
        ),
        parts: vec![("1", plain.to_string()), ("2", html.to_string())],
        ..plain_mail(1, "Parcel", plain)
    };
    let server = FakeServer::start(Script {
        inbox: vec![mail],
        ..Script::default()
    })
    .await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let list = listed(&account, &deps).await;
    assert!(list.items[0].has_formatted);
    assert_eq!(list.items[0].text, plain);
    assert!(!server
        .commands()
        .iter()
        .any(|command| command.contains("BODY.PEEK[2]")));
    let whole = text_with(&account, MailBoxName::Inbox, 1, &deps)
        .await
        .unwrap();
    assert_eq!(whole.text.text, plain);
    assert_eq!(
        whole.formatted.unwrap().text,
        "Your parcel\n\nis on its way (https://acme.example/t)."
    );
    assert_eq!(whole.link_hosts, ["acme.example"]);
}

#[tokio::test]
async fn split_packets_and_unknown_untagged_data_change_nothing() {
    let server = FakeServer::start(Script {
        is_noisy: true,
        is_split: true,
        ..mailbox()
    })
    .await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let list = listed(&account, &deps).await;
    assert!(list.failed_accounts.is_empty());
    assert_eq!(list.items.len(), 3);
    assert!(list.items.iter().all(|mail| !mail.text.is_empty()));
}

#[tokio::test]
async fn no_sent_box_still_lists_the_inbox_and_names_in_english_or_italian_are_found() {
    for (boxes, expected) in [(vec![(INBOX, "")], 2), (vec![(INBOX, ""), (SENT, "")], 3)] {
        let server = FakeServer::start(Script { boxes, ..mailbox() }).await;
        let (deps, _) = server.deps();
        let account = connected(&deps).await;
        let list = listed(&account, &deps).await;
        assert!(list.failed_accounts.is_empty());
        assert_eq!(list.items.len(), expected);
    }
}

#[tokio::test]
async fn a_server_that_hangs_up_in_the_middle_is_a_network_failure() {
    let list = failing_list(Fault::HangUp("UID FETCH")).await;
    assert_eq!(failure(&list).0, "network");
}

#[tokio::test]
async fn a_server_that_never_answers_is_a_timeout() {
    let list = failing_list(Fault::Silence("UID SEARCH")).await;
    assert_eq!(
        failure(&list),
        ("timeout", &*format!("{HOST} took too long to answer"))
    );
}

#[tokio::test]
async fn a_literal_bigger_than_the_cap_is_refused_before_it_is_read() {
    let list = failing_list(Fault::HugeLiteral).await;
    assert_eq!(failure(&list).0, "failed");
}

#[tokio::test]
async fn a_literal_shorter_than_it_says_ends_in_a_failure() {
    let list = failing_list(Fault::ShortLiteral).await;
    assert!(["timeout", "failed", "network"].contains(&failure(&list).0));
}

#[tokio::test]
async fn one_failed_account_does_not_hide_the_other() {
    let server = FakeServer::start(mailbox()).await;
    let (deps, _) = server.deps();
    let good = connected(&deps).await;
    let mut lost = good.clone();
    lost.id = "ffffffffffffffffffffffffffffffff".to_string();
    let request = MailListRequest {
        accounts: vec![lost.clone(), good.clone(), good],
        since: 0,
        can_open_mail: true,
        is_fresh: true,
        is_pressed: false,
    };
    let list = list_with(request, &deps).await;
    assert_eq!(list.items.len(), 3);
    assert_eq!(list.failed_accounts.len(), 1);
    assert_eq!(list.failed_accounts[0].account_id, lost.id);
    assert_eq!(list.failed_accounts[0].kind, "keychain");
}

#[tokio::test]
async fn the_password_is_never_sent_to_another_host_than_the_one_connected() {
    let server = FakeServer::start(mailbox()).await;
    let (deps, _) = server.deps();
    let mut account = connected(&deps).await;
    account.host = "imap.attacker.example".to_string();
    let before = server.commands().len();
    let list = listed(&account, &deps).await;
    assert_eq!(failure(&list).0, "refused");
    assert_eq!(server.commands().len(), before);
}

fn draft(account: &MailAccount) -> MailDraftRequest {
    MailDraftRequest {
        account: account.clone(),
        to: "bo@northwind.example".to_string(),
        subject: "Re: Verbale".to_string(),
        text: "S\u{ec}, confermo.".to_string(),
        in_reply_to: Some("m3@harborline.example".to_string()),
        in_reply_to_uid: None,
        refs: vec!["m3@harborline.example".to_string()],
    }
}

#[tokio::test]
async fn a_draft_is_appended_to_the_drafts_box_with_the_draft_flag() {
    let server = FakeServer::start(mailbox()).await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    put_draft_with(draft(&account), &deps).await.unwrap();
    let appended = server.record.appended.lock().unwrap().clone();
    assert_eq!(appended.len(), 1);
    let (mailbox, command, message) = &appended[0];
    assert_eq!(mailbox, DRAFTS);
    assert_eq!(command, "APPEND ? (\\Draft) ?");
    assert!(message.contains(&format!("From: {ADDRESS}\r\n")));
    assert!(message.ends_with("\r\n\r\nS=C3=AC, confermo.\r\n"));
}

#[tokio::test]
async fn a_mailbox_without_drafts_appends_nothing() {
    let server = FakeServer::start(Script {
        boxes: vec![(INBOX, "")],
        ..Script::default()
    })
    .await;
    let (deps, _) = server.deps();
    let account = connected(&deps).await;
    let error = put_draft_with(draft(&account), &deps).await.unwrap_err();
    assert_eq!(error.kind(), "failed");
    assert!(server.record.appended.lock().unwrap().is_empty());
}
