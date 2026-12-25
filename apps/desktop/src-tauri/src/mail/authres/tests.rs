use super::*;

const GMAIL: &str = "imap.gmail.com";
const ICLOUD: &str = "imap.mail.me.com";
const HOSTED: &str = "imap.cascadia.example";

fn verdict(raw: &str, host: &str, from: &str) -> Verdict {
    verdict_of(&Headers::parse(raw.as_bytes()), host, from)
}

fn verified(signer: &str) -> Verdict {
    Verdict {
        is_verified: true,
        signed_by: Some(signer.to_string()),
    }
}

fn unknown() -> Verdict {
    Verdict::default()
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
    assert_eq!(verdict(forged, GMAIL, "northwind.example"), unknown());
    let failed = "Authentication-Results: mx.google.com; dkim=fail header.i=@northwind.example; dmarc=fail header.from=northwind.example\r\n";
    let both = format!("{failed}{forged}{forged}");
    assert_eq!(verdict(&both, GMAIL, "northwind.example"), unknown());
}

#[test]
fn a_forged_report_that_copies_the_id_never_beats_the_one_above_it() {
    let failed =
        "Authentication-Results: mx.google.com; dmarc=fail header.from=northwind.example\r\n";
    let both = format!("{failed}{GOOGLE_PASS}");
    assert_eq!(verdict(&both, GMAIL, "northwind.example"), unknown());
    let silent = "Authentication-Results: mx.google.com; spf=none\r\n";
    let both = format!("{silent}{GOOGLE_PASS}");
    assert_eq!(verdict(&both, GMAIL, "northwind.example"), unknown());
    let icloud_fail =
        "Authentication-Results: dmarc.icloud.com; dmarc=fail header.from=acme.example\r\n";
    let forged = "Authentication-Results: x.icloud.com; dmarc=pass header.from=acme.example\r\n";
    let both = format!("{icloud_fail}{forged}");
    assert_eq!(verdict(&both, ICLOUD, "acme.example"), unknown());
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
        assert_eq!(verdict(raw, GMAIL, "acme.example"), unknown(), "{raw}");
    }
}

#[test]
fn a_pass_for_another_domain_neither_verifies_nor_signs() {
    for from in ["acme.example", "notnorthwind.example", "example", ""] {
        assert_eq!(verdict(GOOGLE_PASS, GMAIL, from), unknown(), "{from}");
    }
}

#[test]
fn a_passing_signature_without_dmarc_signs_but_does_not_verify() {
    let raw = "Authentication-Results: mx.google.com; dkim=pass header.d=esp.example; dkim=pass header.d=acme.example\r\n";
    assert_eq!(
        verdict(raw, GMAIL, "acme.example"),
        Verdict {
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
