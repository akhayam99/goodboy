use std::time::Duration;

use rustls_pki_types::pem::PemObject;
use rustls_pki_types::{CertificateDer, ServerName, UnixTime};
use webpki::{ring, EndEntityCert, KeyUsage};

use super::domain::Domain;

const MARK_KEY_USAGE: &[u8] = &[0x2b, 0x06, 0x01, 0x05, 0x05, 0x07, 0x03, 0x1f];
const MAX_CHAIN: usize = 6;

#[derive(Debug, PartialEq, Eq)]
pub(super) enum CertificateRefusal {
    Unreadable,
    Untrusted(String),
    WrongName,
}

pub(super) struct CertifyParams<'a> {
    pub pem: &'a [u8],
    pub domain: &'a Domain,
    pub roots: &'a [CertificateDer<'static>],
    pub now_secs: u64,
}

pub(super) fn certified_leaf(
    params: CertifyParams,
) -> Result<CertificateDer<'static>, CertificateRefusal> {
    let CertifyParams {
        pem,
        domain,
        roots,
        now_secs,
    } = params;
    let chain = chain_of(pem)?;
    let (leaf, intermediates) = chain.split_first().ok_or(CertificateRefusal::Unreadable)?;
    let anchors: Vec<_> = roots
        .iter()
        .filter_map(|root| webpki::anchor_from_trusted_cert(root).ok())
        .collect();
    let end_entity = EndEntityCert::try_from(leaf).map_err(untrusted)?;
    end_entity
        .verify_for_usage(
            &[
                ring::ECDSA_P256_SHA256,
                ring::ECDSA_P256_SHA384,
                ring::ECDSA_P384_SHA256,
                ring::ECDSA_P384_SHA384,
                ring::RSA_PKCS1_2048_8192_SHA256,
                ring::RSA_PKCS1_2048_8192_SHA384,
                ring::RSA_PKCS1_2048_8192_SHA512,
            ],
            &anchors,
            intermediates,
            UnixTime::since_unix_epoch(Duration::from_secs(now_secs)),
            KeyUsage::required(MARK_KEY_USAGE),
            None,
            None,
        )
        .map_err(untrusted)?;
    if !covers(&end_entity, domain) {
        return Err(CertificateRefusal::WrongName);
    }
    Ok(leaf.clone())
}

fn untrusted(error: webpki::Error) -> CertificateRefusal {
    CertificateRefusal::Untrusted(format!("{error:?}"))
}

fn chain_of(pem: &[u8]) -> Result<Vec<CertificateDer<'static>>, CertificateRefusal> {
    let chain = CertificateDer::pem_slice_iter(pem)
        .take(MAX_CHAIN + 1)
        .collect::<Result<Vec<_>, _>>()
        .map_err(|_| CertificateRefusal::Unreadable)?;
    if chain.len() > MAX_CHAIN {
        return Err(CertificateRefusal::Unreadable);
    }
    Ok(chain)
}

fn covers(certificate: &EndEntityCert, domain: &Domain) -> bool {
    let organizational = domain.organizational();
    [domain, &organizational]
        .iter()
        .flat_map(|name| {
            [
                name.as_str().to_string(),
                format!("default._bimi.{}", name.as_str()),
            ]
        })
        .filter_map(|name| ServerName::try_from(name).ok())
        .any(|name| certificate.verify_is_valid_for_subject_name(&name).is_ok())
}
