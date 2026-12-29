use super::*;
use crate::mail::imap::bodystructure::Leaf;
use crate::mail::mime::invite::InviteMethod;
use crate::util::test_time::at_most;

const HOST: &str = "imap.gmail.com";

fn leaf(section: &str, mime_type: &str, encoding: &str, size: usize) -> Leaf {
    Leaf {
        section: section.to_string(),
        mime_type: mime_type.to_string(),
        params: vec![("charset".to_string(), b"utf-8".to_vec())],
        encoding: encoding.to_string(),
        size: size as u64,
        is_attached: false,
        disposition_params: Vec::new(),
        version_of: None,
    }
}

fn read(header: &str, mime_type: &str, encoding: &str, body: &str) -> MailMessage {
    let leaf = leaf("1", mime_type, encoding, body.len());
    let leaves = vec![leaf.clone()];
    message_of(
        RawMail {
            account_id: "a1",
            imap_host: HOST,
            mailbox: MailBoxName::Inbox,
            uid: 41,
            at: 1_000,
            header: header.as_bytes(),
            leaves: &leaves,
            body: Some((&leaf, body.as_bytes())),
            calendar: None,
        },
        16 * 1024,
    )
}

struct Case {
    header: &'static str,
    mime_type: &'static str,
    encoding: &'static str,
    body: &'static str,
    from: (&'static str, &'static str),
    subject: &'static str,
    text: &'static str,
}

#[test]
fn real_looking_mails_read_in_italian_and_english() {
    let cases = [
        Case {
            header: "From: =?UTF-8?Q?Nicol=C3=B2_Bianchi?= <nico@harborline.example>\r\nSubject: =?UTF-8?Q?Riesci_a_guardare_il_preventivo_entro_gioved=C3=AC=3F?=\r\n",
            mime_type: "text/plain",
            encoding: "quoted-printable",
            body: "Ciao,\r\npuoi confermare l'offerta di dicembre? =C3=88 urgen=\r\nte.\r\n\r\n> vecchio\r\n",
            from: ("Nicol\u{f2} Bianchi", "nico@harborline.example"),
            subject: "Riesci a guardare il preventivo entro gioved\u{ec}?",
            text: "Ciao,\npuoi confermare l'offerta di dicembre? \u{c8} urgente.\n\n> vecchio",
        },
        Case {
            header: "From: \"Northwind Billing\" <billing@northwind.example>\r\nSubject: Your receipt from\r\n Northwind\r\n",
            mime_type: "text/html",
            encoding: "base64",
            body: "PGh0bWw+PGJvZHk+PHA+UGFpZCAmZXVybzsxMjwvcD48cD5UaGFuayB5b3U8L3A+PC9ib2R5PjwvaHRtbD4=",
            from: ("Northwind Billing", "billing@northwind.example"),
            subject: "Your receipt from Northwind",
            text: "Paid \u{20ac}12\n\nThank you",
        },
        Case {
            header: "From: kim@cascadia.example\r\nSubject: citt\u{e0} update\r\n",
            mime_type: "text/plain",
            encoding: "8bit",
            body: "See you in Turin.\r\n",
            from: ("", "kim@cascadia.example"),
            subject: "citt\u{e0} update",
            text: "See you in Turin.",
        },
        Case {
            header: "Subject\r\n: broken\r\nFrom: not an address\r\n",
            mime_type: "text/plain",
            encoding: "base64",
            body: "%%%%",
            from: ("", ""),
            subject: "",
            text: "",
        },
    ];
    for case in cases {
        let mail = read(case.header, case.mime_type, case.encoding, case.body);
        assert_eq!(
            (mail.from.name.as_str(), mail.from.address.as_str()),
            case.from
        );
        assert_eq!(mail.subject, case.subject);
        assert_eq!(mail.text, case.text);
        assert!(!mail.is_text_cut);
    }
}

#[test]
fn people_threads_and_the_allowed_headers_are_carried() {
    let mail = read(
        "Message-ID: <three@acme.example>\r\nIn-Reply-To: <two@acme.example>\r\nReferences: <one@acme.example>\r\n <two@acme.example>\r\nFrom: ana@acme.example\r\nTo: Bo <bo@northwind.example>, kim@cascadia.example\r\nCc: ops@acme.example\r\nReply-To: Desk <desk@acme.example>\r\nList-Id: Ops <ops.acme.example>\r\nList-Unsubscribe: <mailto:leave@acme.example>\r\nPrecedence: bulk\r\nAuto-Submitted: auto-generated\r\nFeedback-ID: 7:winter:acme\r\nX-Auto-Response-Suppress: All\r\nX-Campaign-Id: winter\r\nX-CampaignID: winter\r\nX-GitHub-Reason: review_requested\r\nX-GitLab-Project-Path: acme/payments-api\r\nX-GitLab-Reply-Key: secret-reply-key\r\nX-Other: no\r\nReceived: from somewhere\r\nAuthentication-Results: mx.google.com; dmarc=pass header.from=acme.example\r\n",
        "text/plain",
        "7bit",
        "ok https://ci.acme.example/1",
    );
    assert_eq!(mail.id, "three@acme.example");
    assert_eq!(mail.refs, vec!["one@acme.example", "two@acme.example"]);
    assert_eq!(
        mail.to,
        vec!["bo@northwind.example", "kim@cascadia.example"]
    );
    assert_eq!(mail.cc, vec!["ops@acme.example"]);
    assert_eq!(mail.reply_to.as_deref(), Some("desk@acme.example"));
    assert_eq!(
        mail.headers.keys().map(String::as_str).collect::<Vec<_>>(),
        vec![
            "auto-submitted",
            "feedback-id",
            "list-id",
            "list-unsubscribe",
            "precedence",
            "x-auto-response-suppress",
            "x-campaign-id",
            "x-campaignid",
            "x-github-reason",
            "x-gitlab-project-path",
        ]
    );
    assert_eq!(mail.headers["list-id"], "Ops <ops.acme.example>");
    assert_eq!(mail.link_hosts, vec!["ci.acme.example"]);
    assert!(mail.is_verified);
    assert_eq!(mail.signed_by, None);
}

#[test]
fn a_mail_without_a_message_id_is_named_by_its_box_and_uid() {
    assert_eq!(
        read("From: a@acme.example\r\n", "text/plain", "7bit", "").id,
        "uid:inbox:41"
    );
    assert_eq!(
        read("Message-ID: bare-id\r\n", "text/plain", "7bit", "").id,
        "bare-id"
    );
}

#[test]
fn header_values_and_long_reference_chains_are_cut() {
    let refs: String = (0..200)
        .map(|index| format!(" <r{index}@acme.example>"))
        .collect();
    let header = format!("List-Id: {}\r\nReferences:{refs}\r\n", "x".repeat(2_000));
    let mail = read(&header, "text/plain", "7bit", "");
    assert_eq!(mail.headers["list-id"].len(), MAX_HEADER_CHARS);
    assert_eq!(mail.refs.len(), MAX_REFS);
    assert_eq!(mail.refs[0], "r0@acme.example");
    assert_eq!(mail.refs[MAX_REFS - 1], "r199@acme.example");
}

#[test]
fn two_senders_are_never_verified() {
    let report = "Authentication-Results: mx.google.com; dmarc=pass header.from=acme.example\r\n";
    for header in [
        "From: a@acme.example, eve@cascadia.example\r\n",
        "From: a@acme.example\r\nFrom: eve@cascadia.example\r\n",
    ] {
        let mail = read(&format!("{report}{header}"), "text/plain", "7bit", "");
        assert!(!mail.is_verified, "{header}");
    }
}

#[test]
fn a_partial_body_is_marked_cut_and_ends_on_a_whole_character() {
    let mut body = leaf("1", "text/plain", "8bit", 100);
    body.size = 100;
    let found = body_text(&body, b"perch\xc3", 1_000);
    assert_eq!(found.text, "perch");
    assert!(found.is_cut);
    let whole = body_text(
        &leaf("1", "text/plain", "8bit", 6),
        "perch\u{e8}".as_bytes(),
        3,
    );
    assert_eq!(whole.text, "per");
    assert!(whole.is_cut);
}

#[test]
fn an_invite_and_the_attachments_come_from_the_structure() {
    let body = leaf("1", "text/plain", "7bit", 2);
    let mut calendar = leaf("2", "text/calendar", "base64", 80);
    calendar.params = vec![("method".to_string(), b"REQUEST".to_vec())];
    let mut file = leaf("3", "application/pdf", "base64", 7_800);
    file.is_attached = true;
    file.disposition_params = vec![("filename".to_string(), b"offerta.pdf".to_vec())];
    let leaves = vec![body.clone(), calendar, file];
    let mail = message_of(
        RawMail {
            account_id: "a1",
            imap_host: HOST,
            mailbox: MailBoxName::Sent,
            uid: 3,
            at: 1,
            header: b"Subject: Planning\r\n",
            leaves: &leaves,
            body: Some((&body, b"ok")),
            calendar: Some(b"QkVHSU46VkVWRU5UClVJRDpwbGFuLTEKRU5EOlZFVkVOVAo="),
        },
        1_000,
    );
    let invite = mail.invite.unwrap();
    assert_eq!(
        (invite.uid.as_str(), invite.method),
        ("plan-1", InviteMethod::Request)
    );
    assert_eq!(mail.attachments.len(), 1);
    assert_eq!(mail.attachments[0].name, "offerta.pdf");
    assert_eq!(mail.attachments[0].size, 5_700);
}

#[test]
fn a_link_of_an_html_mail_is_written_after_its_text_with_its_real_address() {
    let mail = read(
        "Subject: Sign in\r\n",
        "text/html",
        "7bit",
        "<p>Open <a href=\"https://evil.example/a (b)?x=1&amp;y=2\">bank.example</a> now</p><p><a href=\"https://acme.example/\">https://acme.example</a> <a href=\"mailto:a@acme.example\">write</a> <a href=\"https://img.acme.example/go\"><img src=x></a></p><a hidden href=\"https://hidden.example\">no</a>",
    );
    assert_eq!(
        mail.text,
        "Open bank.example (https://evil.example/a%20%28b%29?x=1&y=2) now\n\nhttps://acme.example write (https://img.acme.example/go)"
    );
    let long = format!(
        "<a href=\"https://acme.example/{}\">go</a>",
        "a".repeat(5_000)
    );
    let mail = read("Subject: s\r\n", "text/html", "7bit", &long);
    assert_eq!(mail.text, "go (https://acme.example/)");
}

#[test]
fn the_text_carries_no_direction_marks_or_zero_width_characters() {
    let mail = read(
        "Subject: s\r\n",
        "text/plain",
        "8bit",
        "pay\u{200b}pal \u{202e}moc.elpmaxe\u{2066}",
    );
    assert_eq!(mail.text, "paypal moc.elpmaxe");
}

#[test]
fn a_very_long_references_header_is_read_once() {
    let refs: String = (0..20_000).map(|index| format!("<{index}>")).collect();
    let header = format!("References: {refs}\r\n");
    let started = std::time::Instant::now();
    let mail = read(&header, "text/plain", "7bit", "");
    assert_eq!(mail.refs.len(), MAX_REFS);
    assert!(started.elapsed() < at_most(std::time::Duration::from_secs(1)));
}

#[test]
fn a_cut_text_keeps_only_the_spans_it_still_holds() {
    let html = "<h1>Uno</h1><a href=\"https://acme.example/1\">due</a>";
    let found = body_text(
        &leaf("1", "text/html", "7bit", html.len()),
        html.as_bytes(),
        12,
    );
    assert_eq!(found.text, "Uno\n\ndue (ht");
    assert_eq!(found.spans.map(|spans| spans.len()), Some(1));
    let plain = body_text(&leaf("1", "text/plain", "7bit", 2), b"ok", 12);
    assert_eq!(plain.spans, None);
}
