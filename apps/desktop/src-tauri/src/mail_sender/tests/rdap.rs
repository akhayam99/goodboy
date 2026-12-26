use std::path::Path;

use super::fake_web::{Answer, FakeWeb};
use super::mint::NOW;
use super::Scratch;
use crate::mail_sender::domain::Domain;
use crate::mail_sender::failure::SenderFailure;
use crate::mail_sender::rdap::{domain_age, AgeMemory, AgeParams, MailDomainAge};

const BOOTSTRAP: &str = "https://data.iana.org/rdap/dns.json";
const RECORD: &str = "https://rdap.registry.example/domain/acme.example";
const SERVERS: &str = r#"{"services":[[["example","test"],["https://rdap.registry.example"]]]}"#;
const REGISTERED: &str = r#"{"events":[{"eventAction":"expiration","eventDate":"2030-01-01T00:00:00Z"},{"eventAction":"registration","eventDate":"2000-01-02T03:04:05Z"}]}"#;

fn registry(record: Answer) -> FakeWeb {
    FakeWeb::default()
        .on(BOOTSTRAP, Answer::Body(200, SERVERS.into()))
        .on(RECORD, record)
}

async fn ask(
    web: &FakeWeb,
    domain: &str,
    memory: &AgeMemory,
    data_dir: &Path,
) -> Result<MailDomainAge, SenderFailure> {
    domain_age(AgeParams {
        web,
        domain: &Domain::parse(domain).unwrap(),
        memory,
        data_dir,
        now_ms: NOW as i64 * 1000,
    })
    .await
}

async fn once(web: &FakeWeb, domain: &str) -> Result<MailDomainAge, SenderFailure> {
    let scratch = Scratch::new();
    ask(web, domain, &AgeMemory::new(), scratch.path()).await
}

#[tokio::test]
async fn the_registration_date_is_read_in_milliseconds_and_remembered() {
    let web = registry(Answer::Body(200, REGISTERED.into()));
    let memory = AgeMemory::new();
    let scratch = Scratch::new();

    let age = ask(&web, "news.acme.example", &memory, scratch.path())
        .await
        .unwrap();

    assert_eq!(age.domain, "news.acme.example");
    assert_eq!(age.registered_at, Some(946_782_245_000));
    let again = ask(&web, "acme.example", &memory, scratch.path())
        .await
        .unwrap();
    assert_eq!(again.registered_at, age.registered_at);
    assert_eq!(web.asked(), [BOOTSTRAP, RECORD]);
}

#[tokio::test]
async fn the_list_of_registries_is_kept_on_disk() {
    let web = registry(Answer::Body(200, REGISTERED.into()));
    let scratch = Scratch::new();
    for _ in 0..2 {
        ask(&web, "acme.example", &AgeMemory::new(), scratch.path())
            .await
            .unwrap();
    }
    assert_eq!(web.asked(), [BOOTSTRAP, RECORD, RECORD]);
}

#[tokio::test]
async fn an_unknown_age_is_null_and_not_an_error() {
    let no_server = registry(Answer::Offline);
    assert_eq!(
        once(&no_server, "acme.invalid")
            .await
            .unwrap()
            .registered_at,
        None
    );
    assert_eq!(no_server.asked(), [BOOTSTRAP]);
    for record in [
        Answer::Body(404, Vec::new()),
        Answer::Body(200, br#"{"events":[]}"#.to_vec()),
        Answer::Body(200, b"{}".to_vec()),
    ] {
        let web = registry(record);
        assert_eq!(
            once(&web, "acme.example").await.unwrap().registered_at,
            None
        );
    }
}

#[tokio::test]
async fn network_trouble_is_an_error() {
    for web in [
        registry(Answer::Offline),
        registry(Answer::Body(503, Vec::new())),
        registry(Answer::Body(200, b"<html>".to_vec())),
        registry(Answer::TooBig),
        FakeWeb::default().on(BOOTSTRAP, Answer::Offline),
        FakeWeb::default().on(BOOTSTRAP, Answer::Body(200, b"{}".to_vec())),
    ] {
        let failure = once(&web, "acme.example").await.unwrap_err();
        assert_eq!(failure.kind(), "network");
    }
}

#[tokio::test]
async fn one_https_redirect_is_followed() {
    let other = "https://other.registry.example/domain/acme.example";
    let web = registry(Answer::Redirect(other.to_string()))
        .on(other, Answer::Body(200, REGISTERED.into()));
    assert!(once(&web, "acme.example")
        .await
        .unwrap()
        .registered_at
        .is_some());
}

#[tokio::test]
async fn a_redirect_to_a_private_or_plain_address_is_never_asked() {
    for target in [
        "https://127.0.0.1/domain/acme.example",
        "https://10.0.0.1/domain/acme.example",
        "https://[fd00::1]/domain/acme.example",
        "https://registry.internal/domain/acme.example",
        "http://other.registry.example/domain/acme.example",
        "file:///etc/hosts",
    ] {
        let web = registry(Answer::Redirect(target.to_string()));
        let failure = once(&web, "acme.example").await.unwrap_err();
        assert_eq!(failure.kind(), "refused");
        assert_eq!(web.asked(), [BOOTSTRAP, RECORD]);
    }
}

#[tokio::test]
async fn a_second_redirect_is_not_followed() {
    let other = "https://other.registry.example/domain/acme.example";
    let third = "https://third.registry.example/domain/acme.example";
    let web = registry(Answer::Redirect(other.to_string()))
        .on(other, Answer::Redirect(third.to_string()));
    assert!(once(&web, "acme.example").await.is_err());
    assert_eq!(web.asked(), [BOOTSTRAP, RECORD, other]);
}
