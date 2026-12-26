use rustls_pki_types::pem::PemObject;
use rustls_pki_types::CertificateDer;

const MARK_ROOTS: [&[u8]; 5] = [
    include_bytes!("roots/digicert.pem"),
    include_bytes!("roots/globalsign.pem"),
    include_bytes!("roots/godaddy.pem"),
    include_bytes!("roots/ssl_com_rsa.pem"),
    include_bytes!("roots/ssl_com_ecc.pem"),
];

pub(super) fn mark_roots() -> Vec<CertificateDer<'static>> {
    MARK_ROOTS
        .iter()
        .filter_map(|pem| CertificateDer::from_pem_slice(pem).ok())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use sha2::{Digest, Sha256};

    #[test]
    fn every_pinned_root_has_the_published_fingerprint_and_is_a_trust_anchor() {
        let expected = [
            "504386c9ee8932fecc95fade427f69c3e2534b7310489e300fee448e33c46b42",
            "cd122cb877c6928b9017b0f0b80dbd508196300bbd03cd7356c3beef524e7e0b",
            "6ae4f0b06b187a7fc2b5815d252b637629734ae64a409ccbb53b14a352563d61",
            "8f9d1b7698886782a599b48510651c66a1aa0c5ca3192097bdc68534154bd30d",
            "1b82e7f4910b51e3e802a493acdc17ff58eac8b9eb7c09b52ac6cd2efb83598c",
        ];
        let roots = mark_roots();
        let found: Vec<String> = roots
            .iter()
            .map(|root| {
                Sha256::digest(root.as_ref())
                    .iter()
                    .map(|byte| format!("{byte:02x}"))
                    .collect()
            })
            .collect();
        assert_eq!(found, expected);
        for root in &roots {
            assert!(webpki::anchor_from_trusted_cert(root).is_ok());
        }
    }
}
