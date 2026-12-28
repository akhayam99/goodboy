use super::value::Value;
use crate::mail::mime::charset::decode_unlabelled;
use crate::mail::mime::words::{decode_words, tidy_line};

const MAX_PARTS: usize = 100;
const MAX_PARAMS: usize = 64;
const MAX_NESTING: usize = 16;
const BLANK_PART_BYTES: u64 = 4;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Leaf {
    pub section: String,
    pub mime_type: String,
    pub params: Vec<(String, Vec<u8>)>,
    pub encoding: String,
    pub size: u64,
    pub is_attached: bool,
    pub disposition_params: Vec<(String, Vec<u8>)>,
    pub version_of: Option<String>,
}

fn params_of(value: Option<&Value>) -> Vec<(String, Vec<u8>)> {
    let Some(items) = value.and_then(Value::list) else {
        return Vec::new();
    };
    items
        .as_chunks::<2>()
        .0
        .iter()
        .take(MAX_PARAMS)
        .filter_map(|pair| {
            Some((
                pair[0].string()?.to_ascii_lowercase(),
                pair[1].bytes()?.to_vec(),
            ))
        })
        .collect()
}

fn percent_decoded(bytes: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while let Some(&byte) = bytes.get(index) {
        let decoded = bytes
            .get(index + 1..index + 3)
            .filter(|_| byte == b'%')
            .and_then(|hex| std::str::from_utf8(hex).ok())
            .and_then(|hex| u8::from_str_radix(hex, 16).ok());
        let Some(decoded) = decoded else {
            out.push(byte);
            index += 1;
            continue;
        };
        out.push(decoded);
        index += 3;
    }
    out
}

fn extended(value: &[u8]) -> String {
    let mut parts = value.splitn(3, |byte| *byte == b'\'');
    let (first, second, third) = (parts.next(), parts.next(), parts.next());
    let (Some(label), Some(_), Some(text)) = (first, second, third) else {
        return decode_unlabelled(&percent_decoded(value));
    };
    crate::mail::mime::charset::decode_charset(
        &percent_decoded(text),
        &String::from_utf8_lossy(label),
    )
}

fn named(params: &[(String, Vec<u8>)], key: &str) -> Option<String> {
    let find = |wanted: &str| {
        params
            .iter()
            .find(|(name, _)| name == wanted)
            .map(|(_, value)| value.as_slice())
    };
    if let Some(value) = find(&format!("{key}*")) {
        return Some(extended(value));
    }
    let mut joined = Vec::new();
    let mut is_encoded = false;
    for index in 0..MAX_PARAMS {
        if let Some(value) = find(&format!("{key}*{index}*")) {
            is_encoded = true;
            joined.extend_from_slice(value);
            continue;
        }
        let Some(value) = find(&format!("{key}*{index}")) else {
            break;
        };
        joined.extend_from_slice(value);
    }
    if !joined.is_empty() {
        return Some(match is_encoded {
            true => extended(&joined),
            false => decode_words(&joined),
        });
    }
    find(key).map(decode_words)
}

impl Leaf {
    pub(crate) fn filename(&self) -> Option<String> {
        let found =
            named(&self.disposition_params, "filename").or_else(|| named(&self.params, "name"))?;
        let name: String = tidy_line(&found).chars().take(200).collect();
        (!name.is_empty()).then_some(name)
    }

    pub(crate) fn param(&self, key: &str) -> Option<String> {
        self.params
            .iter()
            .find(|(name, _)| name == key)
            .map(|(_, value)| String::from_utf8_lossy(value).into_owned())
    }

    pub(crate) fn is_calendar(&self) -> bool {
        self.mime_type == "text/calendar" || self.mime_type == "application/ics"
    }
}

fn leaf(items: &[Value], section: String, version_of: Option<&str>) -> Option<Leaf> {
    let kind = items.first()?.string()?.to_ascii_lowercase();
    let subtype = items.get(1)?.string()?.to_ascii_lowercase();
    let disposition_at = match (kind.as_str(), subtype.as_str()) {
        ("text", _) => 9,
        ("message", "rfc822") => 11,
        _ => 8,
    };
    let disposition = items.get(disposition_at).and_then(Value::list);
    let is_attached = disposition
        .and_then(|found| found.first())
        .and_then(Value::string)
        .is_some_and(|found| found.eq_ignore_ascii_case("attachment"));
    Some(Leaf {
        section,
        mime_type: format!("{kind}/{subtype}"),
        params: params_of(items.get(2)),
        encoding: items
            .get(5)
            .and_then(Value::string)
            .unwrap_or_default()
            .to_ascii_lowercase(),
        size: items.get(6).and_then(Value::number).unwrap_or_default(),
        is_attached,
        disposition_params: params_of(disposition.and_then(|found| found.get(1))),
        version_of: version_of.map(str::to_string),
    })
}

fn walk(
    value: &Value,
    section: &str,
    version_of: Option<&str>,
    depth: usize,
    found: &mut Vec<Leaf>,
) {
    let Some(items) = value.list() else {
        return;
    };
    if depth > MAX_NESTING || found.len() >= MAX_PARTS {
        return;
    }
    if !matches!(items.first(), Some(Value::List(_))) {
        let section = match section.is_empty() {
            true => "1".to_string(),
            false => section.to_string(),
        };
        found.extend(leaf(items, section, version_of));
        return;
    }
    let children = items.iter().take_while(|item| item.list().is_some());
    let has_versions = items
        .iter()
        .find_map(Value::string)
        .is_some_and(|kind| kind.eq_ignore_ascii_case("alternative"));
    let version_of = match has_versions {
        true => Some(section),
        false => version_of,
    };
    for (index, child) in children.enumerate().take(MAX_PARTS) {
        let number = index + 1;
        let section = match section.is_empty() {
            true => number.to_string(),
            false => format!("{section}.{number}"),
        };
        walk(child, &section, version_of, depth + 1, found);
    }
}

pub(crate) fn leaves(structure: &Value) -> Vec<Leaf> {
    let mut found = Vec::new();
    walk(structure, "", None, 0, &mut found);
    found
}

pub(crate) fn text_leaf(leaves: &[Leaf]) -> Option<&Leaf> {
    let body = |wanted: &str| {
        leaves
            .iter()
            .find(|leaf| !leaf.is_attached && leaf.mime_type == wanted)
    };
    let filled = |leaf: &&Leaf| leaf.size > BLANK_PART_BYTES;
    let (plain, html) = (body("text/plain"), body("text/html"));
    plain
        .filter(filled)
        .or_else(|| html.filter(filled))
        .or(plain)
        .or(html)
}

pub(crate) fn formatted_leaf(leaves: &[Leaf]) -> Option<&Leaf> {
    let text = text_leaf(leaves).filter(|leaf| leaf.mime_type == "text/plain")?;
    let version_of = text.version_of.as_ref()?;
    let mut formatted = leaves.iter().filter(|leaf| {
        !leaf.is_attached
            && leaf.mime_type == "text/html"
            && leaf.version_of.as_ref() == Some(version_of)
    });
    let only = formatted.next().filter(|leaf| leaf.size > BLANK_PART_BYTES);
    only.filter(|_| formatted.next().is_none())
}

#[cfg(test)]
mod tests;
