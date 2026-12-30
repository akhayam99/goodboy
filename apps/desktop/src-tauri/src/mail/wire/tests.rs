use serde_json::json;

use super::*;
use crate::mail::mime::invite::InviteMethod;
use crate::mail::mime::spans::TextSpanKind;
use crate::util::wire_shape::{assert_wire_roundtrip, assert_wire_value};

fn account_json() -> serde_json::Value {
    json!({
        "id": "0123456789abcdef0123456789abcdef",
        "address": "ana@acme.example",
        "host": "imap.acme.example",
        "port": 993,
        "createdAt": 1_766_600_000_000_i64,
        "source": "imap",
        "macId": null,
    })
}

fn message() -> MailMessage {
    MailMessage {
        id: "plan@acme.example".to_string(),
        account_id: "a1".to_string(),
        mailbox: MailBoxName::Sent,
        uid: 7,
        from: MailFrom {
            name: "Ana".to_string(),
            address: "ana@acme.example".to_string(),
        },
        to: vec!["bo@northwind.example".to_string()],
        cc: vec![],
        reply_to: None,
        subject: "Piano".to_string(),
        at: 5,
        text: "Ciao".to_string(),
        spans: Some(vec![TextSpan {
            kind: TextSpanKind::Title,
            from: 0,
            to: 4,
            end: 4,
        }]),
        is_text_cut: false,
        has_formatted: true,
        headers: BTreeMap::from([("list-id".to_string(), "<ops.acme.example>".to_string())]),
        refs: vec!["a@acme.example".to_string()],
        invite: Some(MailInvite {
            uid: "u1".to_string(),
            method: InviteMethod::Cancel,
        }),
        is_reported: true,
        is_verified: true,
        signed_by: Some("acme.example".to_string()),
        link_hosts: vec!["acme.example".to_string()],
        attachments: vec![MailAttachment {
            name: "a.pdf".to_string(),
            mime_type: "application/pdf".to_string(),
            size: 10,
        }],
    }
}

fn message_json() -> serde_json::Value {
    json!({
        "id": "plan@acme.example",
        "accountId": "a1",
        "box": "sent",
        "uid": 7,
        "from": {"name": "Ana", "address": "ana@acme.example"},
        "to": ["bo@northwind.example"],
        "cc": [],
        "replyTo": null,
        "subject": "Piano",
        "at": 5,
        "text": "Ciao",
        "spans": [{"kind": "title", "from": 0, "to": 4, "end": 4}],
        "isTextCut": false,
        "hasFormatted": true,
        "headers": {"list-id": "<ops.acme.example>"},
        "refs": ["a@acme.example"],
        "invite": {"uid": "u1", "method": "CANCEL"},
        "isReported": true,
        "isVerified": true,
        "signedBy": "acme.example",
        "linkHosts": ["acme.example"],
        "attachments": [{"name": "a.pdf", "mimeType": "application/pdf", "size": 10}],
    })
}

#[test]
fn wire_shape_of_an_account() {
    assert_wire_roundtrip::<MailAccount>(account_json());
}

#[test]
fn wire_shape_of_a_listed_mail_and_a_failed_account() {
    assert_wire_value(
        &MailList {
            items: vec![message()],
            failed_accounts: vec![MailAccountFailure {
                account_id: "a2".to_string(),
                kind: "network".to_string(),
                message: "down".to_string(),
            }],
            sent_missing: vec!["a1".to_string()],
            is_cut: false,
            is_partial: true,
            missed: 2,
            is_waking: false,
            is_busy: true,
            wait_ms: 30_000,
            listed_at: Some(1_766_600_000_000),
        },
        json!({
            "items": [message_json()],
            "failedAccounts": [{"accountId": "a2", "kind": "network", "message": "down"}],
            "sentMissing": ["a1"],
            "isCut": false,
            "isPartial": true,
            "missed": 2,
            "isWaking": false,
            "isBusy": true,
            "waitMs": 30_000,
            "listedAt": 1_766_600_000_000_i64,
        }),
    );
}

#[test]
fn wire_shape_of_an_account_of_the_mail_app() {
    let mut account = account_json();
    account["source"] = json!("mac");
    account["macId"] = json!("AAAA-1");
    account["port"] = json!(0);
    assert_wire_roundtrip::<MailAccount>(account);
    assert_wire_value(
        &MailMacAccount {
            mac_id: "AAAA-1".to_string(),
            address: "ana@acme.example".to_string(),
            host: "imap.acme.example".to_string(),
        },
        json!({"macId": "AAAA-1", "address": "ana@acme.example", "host": "imap.acme.example"}),
    );
    let pane: MailMacPane = serde_json::from_value(json!("automation")).unwrap();
    assert_eq!(pane, MailMacPane::Automation);
}

#[test]
fn wire_shape_of_a_whole_text() {
    assert_wire_value(
        &MailWhole {
            text: MailText {
                text: "Ciao".to_string(),
                spans: None,
                is_text_cut: true,
            },
            formatted: None,
            undrawn: Some("Hello".to_string()),
            link_hosts: vec!["acme.example".to_string()],
        },
        json!({
            "text": {"text": "Ciao", "spans": null, "isTextCut": true},
            "formatted": null,
            "undrawn": "Hello",
            "linkHosts": ["acme.example"],
        }),
    );
}

#[test]
fn wire_shape_of_the_box_names_and_the_changed_event() {
    assert_wire_roundtrip::<MailBoxName>(json!("inbox"));
    assert_wire_value(
        &MailChanged {
            account_id: "a1".to_string(),
        },
        json!({"accountId": "a1"}),
    );
}

#[test]
fn wire_shape_of_the_requests() {
    let connect: MailConnectRequest = serde_json::from_value(json!({
        "address": "ana@acme.example",
        "host": "imap.acme.example",
        "port": 993,
        "password": "p",
    }))
    .unwrap();
    assert_eq!((connect.port, connect.password.as_str()), (993, "p"));
    let list: MailListRequest = serde_json::from_value(
        json!({"accounts": [account_json()], "since": 4, "canOpenMail": true, "isFresh": true, "isPressed": true}),
    )
    .unwrap();
    assert_eq!((list.accounts.len(), list.since), (1, 4));
    assert!(list.is_pressed);
    let draft: MailDraftRequest = serde_json::from_value(json!({
        "account": account_json(),
        "to": "bo@northwind.example",
        "subject": "Re: Piano",
        "text": "Ok",
        "inReplyTo": "a@acme.example",
        "inReplyToUid": 41,
        "refs": ["a@acme.example"],
    }))
    .unwrap();
    assert_eq!(draft.in_reply_to.as_deref(), Some("a@acme.example"));
    assert_eq!(draft.in_reply_to_uid, Some(41));
    assert_eq!(draft.account.created_at, 1_766_600_000_000);
}

#[test]
fn every_wire_key_is_named_in_the_types_the_webview_reads() {
    let types = include_str!("../../../../../../packages/types/src/mail.ts");
    let value = serde_json::to_value(message()).unwrap();
    for key in value.as_object().unwrap().keys() {
        assert!(types.contains(&format!("{key}: ")), "{key}");
    }
}
