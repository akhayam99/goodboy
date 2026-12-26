use std::path::Path;

use super::fake_web::{dns_question, Answer, FakeWeb};
use super::mint::{pem, Authority, LeafSpec, NOW};
use super::{packed, Scratch};
use crate::mail_sender::domain::Domain;
use crate::mail_sender::failure::SenderFailure;
use crate::mail_sender::logo::{sender_logo, LogoParams, MailSenderLogo};

const EVIDENCE: &str = "https://marks.acme.example/m.pem";
const RECORD: &str =
    "v=BIMI1; l=https://marks.acme.example/l.svg; a=https://marks.acme.example/m.pem;";
const MARK: &str = "<svg xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M0 0h1v1z\"/></svg>";

struct Sender {
    root: Authority,
    bytes: Vec<u8>,
}

fn sender(svg: &str) -> Sender {
    let root = Authority::root("Cascadia Mark Root");
    let issuing = root.intermediate("Cascadia Mark Issuing");
    let leaf = issuing.leaf(LeafSpec {
        logo: Some(format!(
            "data:image/svg+xml;base64,{}",
            packed(svg.as_bytes())
        )),
        ..LeafSpec::default()
    });
    let bytes = pem(&[&leaf, &issuing.der]);
    Sender { root, bytes }
}

async fn ask(
    web: &FakeWeb,
    domain: &str,
    sender: &Sender,
    cache_dir: &Path,
) -> Result<MailSenderLogo, SenderFailure> {
    sender_logo(LogoParams {
        resolver: web,
        web,
        domain: &Domain::parse(domain).unwrap(),
        roots: std::slice::from_ref(&sender.root.der),
        cache_dir,
        now_ms: NOW as i64 * 1000,
    })
    .await
}

#[tokio::test]
async fn the_logo_comes_from_inside_the_certificate_and_is_kept() {
    let sender = sender(MARK);
    let scratch = Scratch::new();
    let web = FakeWeb::default()
        .txt("acme.example", &[RECORD])
        .on(EVIDENCE, Answer::Body(200, sender.bytes.clone()));

    let found = ask(&web, "acme.example", &sender, scratch.path())
        .await
        .unwrap();

    assert!(found
        .logo
        .as_deref()
        .unwrap()
        .starts_with("data:image/svg+xml;base64,"));
    assert_eq!(
        web.asked(),
        [dns_question("acme.example"), EVIDENCE.to_string()]
    );
    let again = ask(&web, "acme.example", &sender, scratch.path())
        .await
        .unwrap();
    assert_eq!(again, found);
    assert_eq!(web.asked().len(), 2);
}

#[tokio::test]
async fn a_subdomain_without_a_record_uses_the_organizational_one() {
    let sender = sender(MARK);
    let scratch = Scratch::new();
    let web = FakeWeb::default()
        .txt("acme.example", &[RECORD])
        .on(EVIDENCE, Answer::Body(200, sender.bytes.clone()));

    let found = ask(&web, "news.acme.example", &sender, scratch.path())
        .await
        .unwrap();

    assert_eq!(found.domain, "news.acme.example");
    assert!(found.logo.is_some());
    assert_eq!(web.asked()[1], dns_question("acme.example"));
}

#[tokio::test]
async fn a_subdomain_that_declines_does_not_borrow_the_organizational_logo() {
    let sender = sender(MARK);
    let scratch = Scratch::new();
    let web = FakeWeb::default()
        .txt("news.acme.example", &["v=BIMI1; l=; a=;"])
        .txt("acme.example", &[RECORD]);

    let found = ask(&web, "news.acme.example", &sender, scratch.path())
        .await
        .unwrap();

    assert_eq!(found.logo, None);
    assert_eq!(web.asked().len(), 1);
}

#[tokio::test]
async fn every_refusal_is_a_none_that_is_kept() {
    let good = sender(MARK);
    let scripted = sender("<svg><script/></svg>");
    let other = sender(MARK);
    let cases = [
        (&good, Answer::Body(404, Vec::new())),
        (
            &good,
            Answer::Redirect("https://127.0.0.1/m.pem".to_string()),
        ),
        (&good, Answer::TooBig),
        (&good, Answer::Body(200, b"nothing".to_vec())),
        (&good, Answer::Body(200, other.bytes.clone())),
        (&scripted, Answer::Body(200, scripted.bytes.clone())),
    ];
    for (trusted, answer) in cases {
        let scratch = Scratch::new();
        let web = FakeWeb::default()
            .txt("acme.example", &[RECORD])
            .on(EVIDENCE, answer);
        for _ in 0..2 {
            let found = ask(&web, "acme.example", trusted, scratch.path())
                .await
                .unwrap();
            assert_eq!(found.logo, None);
        }
        assert_eq!(web.asked().len(), 2);
    }
}

#[tokio::test]
async fn an_evidence_address_on_a_private_host_is_never_asked() {
    let sender = sender(MARK);
    for address in [
        "https://127.0.0.1/m.pem",
        "https://[::1]/m.pem",
        "https://169.254.169.254/m.pem",
        "https://printer.local/m.pem",
    ] {
        let scratch = Scratch::new();
        let record = format!("v=BIMI1; a={address}");
        let web = FakeWeb::default().txt("acme.example", &[record.as_str()]);
        let found = ask(&web, "acme.example", &sender, scratch.path())
            .await
            .unwrap();
        assert_eq!(found.logo, None);
        assert_eq!(web.asked(), [dns_question("acme.example")]);
    }
}

#[tokio::test]
async fn a_failed_read_is_an_error_and_is_asked_again() {
    let sender = sender(MARK);
    for web in [
        FakeWeb::default().on(&dns_question("acme.example"), Answer::Offline),
        FakeWeb::default()
            .txt("acme.example", &[RECORD])
            .on(EVIDENCE, Answer::Offline),
        FakeWeb::default()
            .txt("acme.example", &[RECORD])
            .on(EVIDENCE, Answer::Body(503, Vec::new())),
    ] {
        let scratch = Scratch::new();
        for _ in 0..2 {
            let failure = ask(&web, "acme.example", &sender, scratch.path())
                .await
                .unwrap_err();
            assert_eq!(failure.kind(), "network");
        }
        let asked = web.asked();
        assert_eq!(asked.len() % 2, 0);
        assert!(!asked.is_empty());
    }
}

#[tokio::test]
async fn a_computer_without_a_lookup_gets_no_logo_and_keeps_nothing() {
    let sender = sender(MARK);
    let scratch = Scratch::new();
    let web = FakeWeb::default().on(&dns_question("acme.example"), Answer::Unsupported);
    for _ in 0..2 {
        let found = ask(&web, "acme.example", &sender, scratch.path())
            .await
            .unwrap();
        assert_eq!(found.logo, None);
    }
    assert_eq!(web.asked().len(), 2);
}
