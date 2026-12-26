use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use ring::rand::SystemRandom;
use ring::signature::{EcdsaKeyPair, KeyPair, ECDSA_P256_SHA256_ASN1_SIGNING};
use rustls_pki_types::CertificateDer;

pub(super) const NOW: u64 = 1_800_000_000;
pub(super) const MARK_USAGE: &[u8] = &[0x2b, 0x06, 0x01, 0x05, 0x05, 0x07, 0x03, 0x1f];
pub(super) const SERVER_USAGE: &[u8] = &[0x2b, 0x06, 0x01, 0x05, 0x05, 0x07, 0x03, 0x01];
const PAST: (&str, &str) = ("200101000000Z", "210101000000Z");
const CURRENT: (&str, &str) = ("250101000000Z", "450101000000Z");

fn tlv(tag: u8, content: &[u8]) -> Vec<u8> {
    let mut out = vec![tag];
    let length = content.len();
    if length < 0x80 {
        out.push(length as u8);
    }
    if length >= 0x80 {
        let digits: Vec<u8> = length
            .to_be_bytes()
            .into_iter()
            .skip_while(|byte| *byte == 0)
            .collect();
        out.push(0x80 | digits.len() as u8);
        out.extend(digits);
    }
    out.extend_from_slice(content);
    out
}

fn seq(parts: &[Vec<u8>]) -> Vec<u8> {
    tlv(0x30, &parts.concat())
}

fn oid(bytes: &[u8]) -> Vec<u8> {
    tlv(0x06, bytes)
}

fn bits(bytes: &[u8]) -> Vec<u8> {
    let mut content = vec![0];
    content.extend_from_slice(bytes);
    tlv(0x03, &content)
}

fn name(common: &str) -> Vec<u8> {
    let attribute = seq(&[oid(&[0x55, 0x04, 0x03]), tlv(0x0c, common.as_bytes())]);
    seq(&[tlv(0x31, &attribute)])
}

fn signature_algorithm() -> Vec<u8> {
    seq(&[oid(&[0x2a, 0x86, 0x48, 0xce, 0x3d, 0x04, 0x03, 0x02])])
}

fn extension(id: &[u8], is_critical: bool, value: Vec<u8>) -> Vec<u8> {
    let mut parts = vec![oid(id)];
    if is_critical {
        parts.push(tlv(0x01, &[0xff]));
    }
    parts.push(tlv(0x04, &value));
    seq(&parts)
}

fn logotype(data: &str) -> Vec<u8> {
    let details = seq(&[
        tlv(0x16, b"image/svg+xml"),
        seq(&[]),
        seq(&[tlv(0x16, data.as_bytes())]),
    ]);
    let image = seq(&[details]);
    let logotype_data = seq(&[seq(&[image])]);
    seq(&[tlv(0xa2, &tlv(0xa0, &logotype_data))])
}

pub(super) struct Authority {
    name: String,
    key: EcdsaKeyPair,
    pub der: CertificateDer<'static>,
}

#[derive(Clone)]
pub(super) struct LeafSpec {
    pub names: Vec<&'static str>,
    pub usage: &'static [u8],
    pub is_expired: bool,
    pub logo: Option<String>,
}

impl Default for LeafSpec {
    fn default() -> Self {
        Self {
            names: vec!["acme.example"],
            usage: MARK_USAGE,
            is_expired: false,
            logo: None,
        }
    }
}

fn new_key() -> EcdsaKeyPair {
    let random = SystemRandom::new();
    let document = EcdsaKeyPair::generate_pkcs8(&ECDSA_P256_SHA256_ASN1_SIGNING, &random).unwrap();
    EcdsaKeyPair::from_pkcs8(&ECDSA_P256_SHA256_ASN1_SIGNING, document.as_ref(), &random).unwrap()
}

struct Issue<'a> {
    issuer: &'a str,
    signer: &'a EcdsaKeyPair,
    subject: &'a str,
    key: &'a EcdsaKeyPair,
    validity: (&'a str, &'a str),
    extensions: Vec<Vec<u8>>,
}

fn issue(params: Issue) -> CertificateDer<'static> {
    let public_key = seq(&[
        seq(&[
            oid(&[0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01]),
            oid(&[0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07]),
        ]),
        bits(params.key.public_key().as_ref()),
    ]);
    let body = seq(&[
        tlv(0xa0, &tlv(0x02, &[2])),
        tlv(0x02, &[1]),
        signature_algorithm(),
        name(params.issuer),
        seq(&[
            tlv(0x17, params.validity.0.as_bytes()),
            tlv(0x17, params.validity.1.as_bytes()),
        ]),
        name(params.subject),
        public_key,
        tlv(0xa3, &seq(&params.extensions)),
    ]);
    let signature = params.signer.sign(&SystemRandom::new(), &body).unwrap();
    CertificateDer::from(seq(&[
        body,
        signature_algorithm(),
        bits(signature.as_ref()),
    ]))
}

fn authority_extensions(usage: Option<&[u8]>) -> Vec<Vec<u8>> {
    let mut extensions = vec![
        extension(&[0x55, 0x1d, 0x13], true, seq(&[tlv(0x01, &[0xff])])),
        extension(&[0x55, 0x1d, 0x0f], true, tlv(0x03, &[0x01, 0x06])),
    ];
    if let Some(usage) = usage {
        extensions.push(extension(&[0x55, 0x1d, 0x25], false, seq(&[oid(usage)])));
    }
    extensions
}

impl Authority {
    pub(super) fn root(common: &str) -> Self {
        let key = new_key();
        let der = issue(Issue {
            issuer: common,
            signer: &key,
            subject: common,
            key: &key,
            validity: CURRENT,
            extensions: authority_extensions(None),
        });
        Self {
            name: common.to_string(),
            key,
            der,
        }
    }

    pub(super) fn intermediate(&self, common: &str) -> Self {
        let key = new_key();
        let der = issue(Issue {
            issuer: &self.name,
            signer: &self.key,
            subject: common,
            key: &key,
            validity: CURRENT,
            extensions: authority_extensions(Some(MARK_USAGE)),
        });
        Self {
            name: common.to_string(),
            key,
            der,
        }
    }

    pub(super) fn leaf(&self, spec: LeafSpec) -> CertificateDer<'static> {
        let names: Vec<Vec<u8>> = spec
            .names
            .iter()
            .map(|entry| tlv(0x82, entry.as_bytes()))
            .collect();
        let mut extensions = vec![
            extension(&[0x55, 0x1d, 0x25], false, seq(&[oid(spec.usage)])),
            extension(&[0x55, 0x1d, 0x11], false, seq(&names)),
        ];
        if let Some(logo) = &spec.logo {
            let id = [0x2b, 0x06, 0x01, 0x05, 0x05, 0x07, 0x01, 0x0c];
            extensions.push(extension(&id, false, logotype(logo)));
        }
        issue(Issue {
            issuer: &self.name,
            signer: &self.key,
            subject: "Acme Mark",
            key: &new_key(),
            validity: [CURRENT, PAST][usize::from(spec.is_expired)],
            extensions,
        })
    }
}

pub(super) fn pem(chain: &[&CertificateDer]) -> Vec<u8> {
    chain
        .iter()
        .map(|certificate| {
            let encoded = STANDARD.encode(certificate.as_ref());
            let lines: Vec<&str> = encoded
                .as_bytes()
                .chunks(64)
                .map(|line| std::str::from_utf8(line).unwrap())
                .collect();
            format!(
                "-----BEGIN CERTIFICATE-----\n{}\n-----END CERTIFICATE-----\n",
                lines.join("\n")
            )
        })
        .collect::<String>()
        .into_bytes()
}
