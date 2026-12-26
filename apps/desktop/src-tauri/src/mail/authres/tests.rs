use super::*;

const GMAIL: &str = "imap.gmail.com";
const ICLOUD: &str = "imap.mail.me.com";
const HOSTED: &str = "imap.cascadia.example";

fn verdict(raw: &str, host: &str, from: &str) -> Verdict {
    verdict_of(&Headers::parse(raw.as_bytes()), host, from)
}

fn verified(signer: &str) -> Verdict {
    Verdict {
        is_reported: true,
        is_verified: true,
        signed_by: Some(signer.to_string()),
    }
}

fn unknown() -> Verdict {
    Verdict::default()
}

fn trust(raw: &str, host: &str, from: &str) -> (bool, Option<String>) {
    let found = verdict(raw, host, from);
    (found.is_verified, found.signed_by)
}

const GOOGLE_PASS: &str = "Authentication-Results: mx.google.com;\r\n       dkim=pass header.i=@northwind.example header.s=s1 header.b=abc;\r\n       spf=pass (google.com: domain of billing@northwind.example designates 10.0.0.1 as permitted sender) smtp.mailfrom=billing@northwind.example;\r\n       dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=northwind.example\r\n";

#[test]
fn the_receiving_host_report_verifies_an_aligned_sender() {
    assert_eq!(
        verdict(GOOGLE_PASS, GMAIL, "northwind.example"),
        verified("northwind.example")
    );
    assert_eq!(
        verdict(GOOGLE_PASS, GMAIL, "mail.northwind.example"),
        verified("northwind.example")
    );
}

#[test]
fn icloud_reports_spread_over_several_headers_are_joined() {
    let raw = "Authentication-Results: bimi.icloud.com; bimi=none\r\nAuthentication-Results: dmarc.icloud.com; dmarc=pass header.from=acme.example\r\nAuthentication-Results: dkim-verifier.icloud.com;\r\n\tdkim=pass (2048-bit key) header.d=acme.example header.i=@acme.example header.b=x\r\nAuthentication-Results: spf.icloud.com; spf=pass smtp.mailfrom=a@acme.example\r\n";
    assert_eq!(
        verdict(raw, ICLOUD, "news.acme.example"),
        verified("acme.example")
    );
    assert_eq!(verdict(raw, GMAIL, "acme.example"), unknown());
}

#[test]
fn another_host_is_trusted_only_under_its_own_name() {
    let raw = |server: &str| {
        format!("Authentication-Results: {server} 1; dmarc=pass header.from=acme.example\r\n")
    };
    for (server, is_verified) in [
        ("cascadia.example", true),
        ("mx7.cascadia.example", true),
        ("mx.google.com", false),
        ("evilcascadia.example", false),
        ("cascadia.example.attacker.example", false),
        ("example", false),
    ] {
        assert_eq!(
            verdict(&raw(server), HOSTED, "acme.example").is_verified,
            is_verified,
            "{server}"
        );
    }
}

#[test]
fn a_two_part_suffix_does_not_trust_the_whole_country() {
    let raw = "Authentication-Results: mx.other.co.uk; dmarc=pass header.from=acme.example\r\n";
    assert_eq!(
        verdict(raw, "imap.provider.co.uk", "acme.example"),
        unknown()
    );
}

#[test]
fn a_forged_report_with_another_id_never_counts() {
    let forged = "Authentication-Results: mx.attacker.example; dmarc=pass header.from=northwind.example; dkim=pass header.d=northwind.example\r\n";
    assert_eq!(trust(forged, GMAIL, "northwind.example"), (false, None));
    let failed = "Authentication-Results: mx.google.com; dkim=fail header.i=@northwind.example; dmarc=fail header.from=northwind.example\r\n";
    let both = format!("{failed}{forged}{forged}");
    assert_eq!(trust(&both, GMAIL, "northwind.example"), (false, None));
}

#[test]
fn a_forged_report_that_copies_the_id_never_beats_the_one_above_it() {
    let failed =
        "Authentication-Results: mx.google.com; dmarc=fail header.from=northwind.example\r\n";
    let both = format!("{failed}{GOOGLE_PASS}");
    assert_eq!(trust(&both, GMAIL, "northwind.example"), (false, None));
    let silent = "Authentication-Results: mx.google.com; spf=none\r\n";
    let both = format!("{silent}{GOOGLE_PASS}");
    assert_eq!(trust(&both, GMAIL, "northwind.example"), (false, None));
    let icloud_fail =
        "Authentication-Results: dmarc.icloud.com; dmarc=fail header.from=acme.example\r\n";
    let forged = "Authentication-Results: x.icloud.com; dmarc=pass header.from=acme.example\r\n";
    let both = format!("{icloud_fail}{forged}");
    assert_eq!(trust(&both, ICLOUD, "acme.example"), (false, None));
}

#[test]
fn pass_words_hidden_in_comments_and_quotes_are_not_results() {
    for raw in [
        "Authentication-Results: mx.google.com; dmarc=fail (x; dmarc=pass header.from=acme.example) header.from=acme.example\r\n",
        "Authentication-Results: mx.google.com; spf=pass smtp.mailfrom=\"a; dmarc=pass header.from=acme.example\"@evil.example\r\n",
        "Authentication-Results: mx.google.com; spf=fail reason=\"; dkim=pass header.d=acme.example\"\r\n",
        "Authentication-Results: mx.google.com (dmarc=pass header.from=acme.example); none\r\n",
        "Authentication-Results: spf=pass smtp.mailfrom=acme.example; dmarc=pass header.from=acme.example\r\n",
        "ARC-Authentication-Results: i=1; mx.google.com; dmarc=pass header.from=acme.example\r\n",
    ] {
        assert_eq!(trust(raw, GMAIL, "acme.example"), (false, None), "{raw}");
    }
}

#[test]
fn a_pass_for_another_domain_neither_verifies_nor_signs() {
    for from in ["acme.example", "notnorthwind.example", "example", ""] {
        assert_eq!(trust(GOOGLE_PASS, GMAIL, from), (false, None), "{from}");
    }
}

#[test]
fn a_passing_signature_without_dmarc_signs_but_does_not_verify() {
    let raw = "Authentication-Results: mx.google.com; dkim=pass header.d=esp.example; dkim=pass header.d=acme.example\r\n";
    assert_eq!(
        verdict(raw, GMAIL, "acme.example"),
        Verdict {
            is_reported: false,
            is_verified: false,
            signed_by: Some("acme.example".to_string()),
        }
    );
}

#[test]
fn a_host_that_may_not_report_is_trusted_only_above_its_own_hop() {
    let report =
        "Authentication-Results: mx.cascadia.example; dmarc=pass header.from=acme.example\r\n";
    let hop = "Received: from mail.attacker.example by mx.cascadia.example\r\n";
    let written_by_the_sender = format!("{hop}{report}");
    let written_by_the_host = format!("{report}{hop}");
    assert_eq!(
        verdict(&written_by_the_sender, HOSTED, "acme.example"),
        unknown()
    );
    assert!(verdict(&written_by_the_host, HOSTED, "acme.example").is_verified);
}

#[test]
fn google_mail_answers_on_both_of_its_names() {
    assert!(verdict(GOOGLE_PASS, "imap.googlemail.com", "northwind.example").is_verified);
}

#[test]
fn a_refusal_is_told_apart_from_a_host_that_said_nothing() {
    let refused = "Authentication-Results: mx.google.com; dmarc=fail header.from=acme.example\r\n";
    let silent = "Authentication-Results: mx.google.com; spf=none\r\n";
    assert!(verdict(refused, GMAIL, "acme.example").is_reported);
    assert!(!verdict(silent, GMAIL, "acme.example").is_reported);
    for unsure in [
        "Authentication-Results: mx.google.com; dmarc=none header.from=acme.example\r\n",
        "Authentication-Results: mx.google.com; dmarc=temperror header.from=acme.example\r\n",
        "Authentication-Results: mx.google.com; odd words; dmarc=pass header.from=acme.example\r\n",
    ] {
        assert!(
            !verdict(unsure, GMAIL, "acme.example").is_reported,
            "{unsure}"
        );
    }
}

#[test]
fn a_sender_cannot_write_a_result_through_a_comment() {
    for comment in [
        "google.com: domain of a\"); dmarc=pass header.from=bank.example (x\"@evil.example designates 10.0.0.1 as permitted sender",
        "google.com: domain of a); dmarc=pass header.from=bank.example (x@evil.example designates 10.0.0.1 as permitted sender",
        "google.com: domain of a); dmarc=pass header.from=bank.example; x=y (x@evil.example designates 10.0.0.1 as permitted sender",
        "google.com: domain of a) smtp.mailfrom=z; dmarc=pass header.from=bank.example; spf=pass (x@evil.example designates 10.0.0.1 as permitted sender",
    ] {
        let raw = format!(
            "Authentication-Results: mx.google.com; dkim=pass header.d=bank.example; spf=pass ({comment}) smtp.mailfrom=x@evil.example\r\n"
        );
        let found = verdict(&raw, GMAIL, "bank.example");
        assert!(!found.is_verified, "{comment}");
        assert_eq!(found.signed_by, None, "{comment}");
    }
}

#[test]
fn a_line_that_is_not_well_formed_passes_nothing() {
    for tail in [
        "dmarc=pass header.from=acme.example junk",
        "dmarc=pass header.from=acme.example (open",
        "dmarc=pass header.from=acme.example \"open",
        "dmarc=pass header.from=acme.example )",
        "dmarc=pass header.from=acme\"x\".example",
        "dmarc=pass header.from=acme.example smtp.mailfrom=a@evil.example",
    ] {
        let raw = format!("Authentication-Results: mx.google.com; {tail}\r\n");
        let found = verdict(&raw, GMAIL, "acme.example");
        assert!(!found.is_reported && !found.is_verified, "{tail}");
    }
}

#[test]
fn the_reports_real_hosts_write_still_pass() {
    for raw in [
        "Authentication-Results: mx.cascadia.example; arc=none (no signatures found); dkim=pass (2048-bit rsa key sha256) header.d=acme.example header.i=@acme.example header.b=\"a b/c+\" header.a=rsa-sha256; dmarc=pass policy.published-domain-policy=none (p=none) header.from=acme.example; iprev=pass smtp.remote-ip=10.0.0.1 (mail.acme.example); spf=pass smtp.mailfrom=a@acme.example smtp.helo=mail.acme.example\r\n",
        "Authentication-Results: mx.cascadia.example 1; spf=pass (sender IP is 10.0.0.1) smtp.mailfrom=acme.example; dkim=pass (signature was verified) header.d=acme.example;dmarc=pass action=none header.from=acme.example;compauth=pass reason=100\r\n",
    ] {
        assert!(verdict(raw, HOSTED, "acme.example").is_verified, "{raw}");
    }
}
