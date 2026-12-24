use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use sha2::{Digest, Sha256};

pub(crate) const AAGUID: [u8; 16] = [
    0x9d, 0x0c, 0x6b, 0x1e, 0x4f, 0x3a, 0x4c, 0x8e, 0xb2, 0xa7, 0x60, 0xd5, 0xf1, 0xe8, 0x3a, 0x94,
];

pub(crate) const PUBLIC_POINT_BYTES: usize = 65;
pub(crate) const CREDENTIAL_ID_BYTES: usize = 32;
pub(crate) const ES256: i64 = -7;

const FLAG_PRESENT: u8 = 0x01;
const FLAG_VERIFIED: u8 = 0x04;
const FLAG_ATTESTED: u8 = 0x40;
const COUNTER: [u8; 4] = [0, 0, 0, 0];
const COORDINATE_BYTES: usize = 32;

const CBOR_BYTES: u8 = 2;
const CBOR_TEXT: u8 = 3;
const CBOR_MAP: u8 = 5;
const CBOR_MINUS_SEVEN: u8 = 0x26;

const SPKI_PREFIX: [u8; 26] = [
    0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a,
    0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Ceremony {
    Create,
    Get,
}

impl Ceremony {
    fn client_type(self) -> &'static str {
        match self {
            Ceremony::Create => "webauthn.create",
            Ceremony::Get => "webauthn.get",
        }
    }
}

pub(crate) fn b64(bytes: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(bytes)
}

pub(crate) fn un_b64(text: &str) -> Option<Vec<u8>> {
    URL_SAFE_NO_PAD.decode(text.trim_end_matches('=')).ok()
}

fn json_text(text: &str) -> String {
    let mut quoted = String::with_capacity(text.len() + 2);
    quoted.push('"');
    for character in text.chars() {
        match character {
            '"' => quoted.push_str("\\\""),
            '\\' => quoted.push_str("\\\\"),
            low if (low as u32) < 0x20 => quoted.push_str(&format!("\\u{:04x}", low as u32)),
            plain => quoted.push(plain),
        }
    }
    quoted.push('"');
    quoted
}

pub(crate) fn client_data(ceremony: Ceremony, challenge: &[u8], origin: &str) -> Vec<u8> {
    format!(
        "{{\"type\":{},\"challenge\":{},\"origin\":{},\"crossOrigin\":false}}",
        json_text(ceremony.client_type()),
        json_text(&b64(challenge)),
        json_text(origin),
    )
    .into_bytes()
}

fn cbor_head(major: u8, length: usize) -> Vec<u8> {
    let lead = major << 5;
    match length {
        0..=23 => vec![lead | length as u8],
        24..=255 => vec![lead | 24, length as u8],
        _ => vec![lead | 25, (length >> 8) as u8, length as u8],
    }
}

fn cbor_bytes(bytes: &[u8]) -> Vec<u8> {
    let mut encoded = cbor_head(CBOR_BYTES, bytes.len());
    encoded.extend_from_slice(bytes);
    encoded
}

fn cbor_text(text: &str) -> Vec<u8> {
    let mut encoded = cbor_head(CBOR_TEXT, text.len());
    encoded.extend_from_slice(text.as_bytes());
    encoded
}

fn cose_key(public_point: &[u8; PUBLIC_POINT_BYTES]) -> Vec<u8> {
    let (x, y) = public_point[1..].split_at(COORDINATE_BYTES);
    let mut key = cbor_head(CBOR_MAP, 5);
    key.extend_from_slice(&[0x01, 0x02, 0x03, CBOR_MINUS_SEVEN, 0x20, 0x01, 0x21]);
    key.extend(cbor_bytes(x));
    key.push(0x22);
    key.extend(cbor_bytes(y));
    key
}

fn rp_hash(rp_id: &str) -> [u8; 32] {
    Sha256::digest(rp_id.as_bytes()).into()
}

pub(crate) fn created_auth_data(
    rp_id: &str,
    credential_id: &[u8; CREDENTIAL_ID_BYTES],
    public_point: &[u8; PUBLIC_POINT_BYTES],
) -> Vec<u8> {
    let mut data = rp_hash(rp_id).to_vec();
    data.push(FLAG_PRESENT | FLAG_VERIFIED | FLAG_ATTESTED);
    data.extend_from_slice(&COUNTER);
    data.extend_from_slice(&AAGUID);
    data.extend_from_slice(&(CREDENTIAL_ID_BYTES as u16).to_be_bytes());
    data.extend_from_slice(credential_id);
    data.extend(cose_key(public_point));
    data
}

pub(crate) fn asserted_auth_data(rp_id: &str) -> Vec<u8> {
    let mut data = rp_hash(rp_id).to_vec();
    data.push(FLAG_PRESENT | FLAG_VERIFIED);
    data.extend_from_slice(&COUNTER);
    data
}

pub(crate) fn signed_bytes(auth_data: &[u8], client_data: &[u8]) -> Vec<u8> {
    let mut message = auth_data.to_vec();
    message.extend_from_slice(&Sha256::digest(client_data));
    message
}

pub(crate) fn attestation_object(auth_data: &[u8], signature: &[u8]) -> Vec<u8> {
    let mut object = cbor_head(CBOR_MAP, 3);
    object.extend(cbor_text("fmt"));
    object.extend(cbor_text("packed"));
    object.extend(cbor_text("attStmt"));
    object.extend(cbor_head(CBOR_MAP, 2));
    object.extend(cbor_text("alg"));
    object.push(CBOR_MINUS_SEVEN);
    object.extend(cbor_text("sig"));
    object.extend(cbor_bytes(signature));
    object.extend(cbor_text("authData"));
    object.extend(cbor_bytes(auth_data));
    object
}

pub(crate) fn spki(public_point: &[u8; PUBLIC_POINT_BYTES]) -> Vec<u8> {
    let mut der = SPKI_PREFIX.to_vec();
    der.extend_from_slice(public_point);
    der
}

#[cfg(test)]
mod tests {
    use super::*;

    fn point() -> [u8; PUBLIC_POINT_BYTES] {
        let mut point = [0u8; PUBLIC_POINT_BYTES];
        point[0] = 0x04;
        for (index, byte) in point.iter_mut().enumerate().skip(1) {
            *byte = index as u8;
        }
        point
    }

    fn hex(bytes: &[u8]) -> String {
        bytes.iter().map(|byte| format!("{byte:02x}")).collect()
    }

    #[test]
    fn the_aaguid_never_changes() {
        assert_eq!(hex(&AAGUID), "9d0c6b1e4f3a4c8eb2a760d5f1e83a94");
    }

    #[test]
    fn client_data_follows_the_spec_order_and_escapes_the_origin() {
        let data = client_data(
            Ceremony::Create,
            &[0xfb, 0xff, 0x00],
            "https://harborline.test",
        );
        assert_eq!(
            String::from_utf8(data).unwrap(),
            "{\"type\":\"webauthn.create\",\"challenge\":\"-_8A\",\"origin\":\"https://harborline.test\",\"crossOrigin\":false}"
        );
        let nasty = client_data(Ceremony::Get, &[1], "https://a\"b\\c\u{1}.test");
        let text = String::from_utf8(nasty).unwrap();
        assert!(text.starts_with("{\"type\":\"webauthn.get\","));
        assert!(text.contains("\"origin\":\"https://a\\\"b\\\\c\\u0001.test\""));
        let parsed: serde_json::Value = serde_json::from_str(&text).unwrap();
        assert_eq!(parsed["origin"], "https://a\"b\\c\u{1}.test");
        assert_eq!(parsed["crossOrigin"], false);
    }

    #[test]
    fn base64url_has_no_padding_and_reads_padded_text() {
        assert_eq!(b64(&[0xfb, 0xff]), "-_8");
        assert_eq!(un_b64("-_8"), Some(vec![0xfb, 0xff]));
        assert_eq!(un_b64("-_8="), Some(vec![0xfb, 0xff]));
        assert_eq!(un_b64("+/8"), None);
        assert_eq!(un_b64("not base64!"), None);
    }

    #[test]
    fn the_cose_key_matches_the_known_vector() {
        let key = cose_key(&point());
        let x: String = (1..=32).map(|byte: u8| format!("{byte:02x}")).collect();
        let y: String = (33..=64).map(|byte: u8| format!("{byte:02x}")).collect();
        assert_eq!(hex(&key), format!("a5010203262001215820{x}225820{y}"));
    }

    #[test]
    fn created_auth_data_sets_present_verified_attested_and_a_zero_counter() {
        let id = [7u8; CREDENTIAL_ID_BYTES];
        let data = created_auth_data("harborline.test", &id, &point());
        assert_eq!(&data[..32], Sha256::digest(b"harborline.test").as_slice());
        assert_eq!(data[32], 0x45);
        assert_eq!(&data[33..37], &[0, 0, 0, 0]);
        assert_eq!(&data[37..53], &AAGUID);
        assert_eq!(&data[53..55], &[0, 32]);
        assert_eq!(&data[55..87], &id);
        assert_eq!(&data[87..], cose_key(&point()).as_slice());
    }

    #[test]
    fn asserted_auth_data_is_the_hash_the_flags_and_a_zero_counter() {
        let data = asserted_auth_data("harborline.test");
        assert_eq!(data.len(), 37);
        assert_eq!(data[32], 0x05);
        assert_eq!(&data[33..], &[0, 0, 0, 0]);
    }

    #[test]
    fn no_flag_ever_says_the_key_is_backed_up() {
        let backup_bits = 0x08 | 0x10;
        let created = created_auth_data("acme.test", &[1u8; CREDENTIAL_ID_BYTES], &point());
        assert_eq!(created[32] & backup_bits, 0);
        assert_eq!(asserted_auth_data("acme.test")[32] & backup_bits, 0);
    }

    #[test]
    fn the_attestation_object_is_packed_self_attestation_in_canonical_order() {
        let object = attestation_object(&[0xaa; 3], &[0xbb; 2]);
        assert_eq!(
            hex(&object),
            "a363666d74667061636b65646761747453746d74a263616c67266373696742bbbb686175746844617461 43aaaaaa"
                .replace(' ', "")
        );
        let long = attestation_object(&[0xaa; 164], &[0xbb; 72]);
        let head = &long[long.len() - 164 - 2..long.len() - 164];
        assert_eq!(head, &[0x58, 164]);
    }

    #[test]
    fn the_spki_wraps_the_point_in_the_p256_header() {
        let der = spki(&point());
        assert_eq!(der.len(), 91);
        assert_eq!(
            hex(&der[..26]),
            "3059301306072a8648ce3d020106082a8648ce3d030107034200"
        );
        assert_eq!(&der[26..], &point());
    }
}
