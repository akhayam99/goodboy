use rustls_pki_types::CertificateDer;

use super::mint::{pem, Authority, LeafSpec, NOW, SERVER_USAGE};
use crate::mail_sender::certificate::{certified_leaf, CertificateRefusal, CertifyParams};
use crate::mail_sender::domain::Domain;

struct Chain {
    root: Authority,
    issuing: Authority,
}

fn chain() -> Chain {
    let root = Authority::root("Harborline Mark Root");
    let issuing = root.intermediate("Harborline Mark Issuing");
    Chain { root, issuing }
}

fn check(
    bytes: &[u8],
    domain: &str,
    root: &CertificateDer<'static>,
) -> Result<CertificateDer<'static>, CertificateRefusal> {
    certified_leaf(CertifyParams {
        pem: bytes,
        domain: &Domain::parse(domain).unwrap(),
        roots: std::slice::from_ref(root),
        now_secs: NOW,
    })
}

fn refused_as(result: Result<CertificateDer, CertificateRefusal>, reason: &str) {
    let Err(CertificateRefusal::Untrusted(found)) = result else {
        panic!("expected {reason}, got another answer");
    };
    assert!(found.contains(reason), "expected {reason}, got {found}");
}

#[test]
fn a_mark_certificate_chained_to_a_pinned_root_passes() {
    let Chain { root, issuing } = chain();
    let leaf = issuing.leaf(LeafSpec::default());
    let bytes = pem(&[&leaf, &issuing.der, &root.der]);
    for domain in ["acme.example", "news.mail.acme.example"] {
        assert_eq!(check(&bytes, domain, &root.der), Ok(leaf.clone()));
    }
}

#[test]
fn a_name_on_the_bimi_selector_covers_the_domain() {
    let Chain { root, issuing } = chain();
    let leaf = issuing.leaf(LeafSpec {
        names: vec!["default._bimi.acme.example"],
        ..LeafSpec::default()
    });
    assert!(check(&pem(&[&leaf, &issuing.der]), "acme.example", &root.der).is_ok());
}

#[test]
fn another_key_usage_is_refused() {
    let Chain { root, issuing } = chain();
    let leaf = issuing.leaf(LeafSpec {
        usage: SERVER_USAGE,
        ..LeafSpec::default()
    });
    refused_as(
        check(&pem(&[&leaf, &issuing.der]), "acme.example", &root.der),
        "RequiredEkuNotFound",
    );
}

#[test]
fn an_expired_certificate_is_refused() {
    let Chain { root, issuing } = chain();
    let leaf = issuing.leaf(LeafSpec {
        is_expired: true,
        ..LeafSpec::default()
    });
    refused_as(
        check(&pem(&[&leaf, &issuing.der]), "acme.example", &root.der),
        "CertExpired",
    );
}

#[test]
fn a_certificate_for_another_name_is_refused() {
    let Chain { root, issuing } = chain();
    let leaf = issuing.leaf(LeafSpec::default());
    let bytes = pem(&[&leaf, &issuing.der]);
    for domain in ["northwind.example", "notacme.example"] {
        assert_eq!(
            check(&bytes, domain, &root.der),
            Err(CertificateRefusal::WrongName)
        );
    }
}

#[test]
fn a_root_that_is_not_pinned_is_refused_even_when_the_chain_carries_it() {
    let Chain { root, issuing } = chain();
    let pinned = Authority::root("Northwind Mark Root");
    let leaf = issuing.leaf(LeafSpec::default());
    refused_as(
        check(&pem(&[&leaf, &issuing.der]), "acme.example", &pinned.der),
        "UnknownIssuer",
    );
    let carried = pem(&[&leaf, &issuing.der, &root.der]);
    assert!(matches!(
        check(&carried, "acme.example", &pinned.der),
        Err(CertificateRefusal::Untrusted(_))
    ));
}

#[test]
fn a_root_with_the_same_name_and_another_key_is_refused() {
    let Chain { issuing, .. } = chain();
    let impostor = Authority::root("Harborline Mark Root");
    let leaf = issuing.leaf(LeafSpec::default());
    assert!(check(&pem(&[&leaf, &issuing.der]), "acme.example", &impostor.der).is_err());
}

#[test]
fn a_chain_that_does_not_start_with_the_leaf_is_refused() {
    let Chain { root, issuing } = chain();
    let leaf = issuing.leaf(LeafSpec::default());
    let reversed = pem(&[&root.der, &issuing.der, &leaf]);
    assert!(check(&reversed, "acme.example", &root.der).is_err());
    assert!(check(&pem(&[&issuing.der, &leaf]), "acme.example", &root.der).is_err());
}

#[test]
fn an_unreadable_or_endless_chain_is_refused() {
    let Chain { root, issuing } = chain();
    let leaf = issuing.leaf(LeafSpec::default());
    let long = pem(&[&leaf; 7]);
    for bytes in [
        &b""[..],
        b"<html></html>",
        b"-----BEGIN CERTIFICATE-----\n!!\n-----END CERTIFICATE-----\n",
        &long,
    ] {
        assert_eq!(
            check(bytes, "acme.example", &root.der),
            Err(CertificateRefusal::Unreadable)
        );
    }
    let junk = pem(&[&CertificateDer::from(vec![0x30, 0x82, 0xff, 0xff])]);
    assert!(check(&junk, "acme.example", &root.der).is_err());
}

#[test]
fn the_pinned_production_roots_do_not_trust_a_minted_chain() {
    let Chain { issuing, .. } = chain();
    let leaf = issuing.leaf(LeafSpec::default());
    let bytes = pem(&[&leaf, &issuing.der]);
    let result = certified_leaf(CertifyParams {
        pem: &bytes,
        domain: &Domain::parse("acme.example").unwrap(),
        roots: &crate::mail_sender::roots::mark_roots(),
        now_secs: NOW,
    });
    refused_as(result, "UnknownIssuer");
}
