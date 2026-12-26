use super::der::{self, Value};

const LOGOTYPE_ID: &[u8] = &[0x2b, 0x06, 0x01, 0x05, 0x05, 0x07, 0x01, 0x0c];
const EXTENSIONS_TAG: u8 = 0xa3;
const SUBJECT_LOGO_TAG: u8 = 0xa2;
const EMBEDDED_PREFIX: &[u8] = b"data:image/svg+xml;base64,";
const MAX_DEPTH: usize = 12;

pub(super) fn embedded_logo(certificate: &[u8]) -> Option<&str> {
    let (certificate, _) = der::read(certificate)?;
    let extensions = certificate
        .child(der::SEQUENCE)?
        .child(EXTENSIONS_TAG)?
        .child(der::SEQUENCE)?;
    let logotype = extensions.children().into_iter().find(|extension| {
        extension
            .child(der::OBJECT_ID)
            .is_some_and(|id| id.content == LOGOTYPE_ID)
    })?;
    let (value, _) = der::read(logotype.child(der::OCTET_STRING)?.content)?;
    let data = data_uri(value.child(SUBJECT_LOGO_TAG)?, MAX_DEPTH)?;
    std::str::from_utf8(data.strip_prefix(EMBEDDED_PREFIX)?).ok()
}

fn data_uri(value: Value<'_>, depth: usize) -> Option<&[u8]> {
    if value.tag == der::IA5_STRING && value.content.starts_with(EMBEDDED_PREFIX) {
        return Some(value.content);
    }
    if depth == 0 || !value.is_constructed() {
        return None;
    }
    value
        .children()
        .into_iter()
        .find_map(|child| data_uri(child, depth - 1))
}
