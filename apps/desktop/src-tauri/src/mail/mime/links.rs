use super::words::is_hidden_mark;

const MAX_HOSTS: usize = 20;
const MAX_HOST_BYTES: usize = 253;
const MAX_ADDRESS_BYTES: usize = 2_000;
const ENCODED: [(char, &str); 6] = [
    ('"', "%22"),
    ('\'', "%27"),
    ('<', "%3C"),
    ('>', "%3E"),
    ('(', "%28"),
    (')', "%29"),
];

pub(crate) fn written_address(href: &str) -> Option<String> {
    let clean: String = href
        .trim()
        .chars()
        .filter(|character| !character.is_control() && !is_hidden_mark(*character))
        .collect();
    let (scheme, rest) = clean.split_once("://")?;
    if !(scheme.eq_ignore_ascii_case("http") || scheme.eq_ignore_ascii_case("https")) {
        return None;
    }
    if rest.is_empty() {
        return None;
    }
    let mut address = String::with_capacity(clean.len());
    for character in clean.chars() {
        if character.is_whitespace() {
            address.push_str("%20");
            continue;
        }
        match ENCODED.iter().find(|(found, _)| *found == character) {
            Some((_, code)) => address.push_str(code),
            None => address.push(character),
        }
    }
    if address.len() <= MAX_ADDRESS_BYTES {
        return Some(address);
    }
    let end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
    let authority = &rest[..end];
    (authority.len() <= MAX_HOST_BYTES).then(|| format!("{scheme}://{authority}/"))
}

#[derive(Default)]
pub(crate) struct LinkHosts {
    hosts: Vec<String>,
}

fn has_web_scheme(before: &str) -> bool {
    let bytes = before.as_bytes();
    [&b"http"[..], b"https"].iter().any(|scheme| {
        bytes.len() >= scheme.len()
            && bytes[bytes.len() - scheme.len()..].eq_ignore_ascii_case(scheme)
    })
}

fn host_at(after: &str) -> Option<String> {
    let end = after
        .find(|character: char| {
            character.is_whitespace()
                || matches!(
                    character,
                    '/' | '?' | '#' | '"' | '\'' | '<' | '>' | '\\' | ')' | ']' | ','
                )
        })
        .unwrap_or(after.len());
    let authority = &after[..end];
    let host = authority.rsplit('@').next()?;
    let host = host.split(':').next()?.trim_end_matches('.');
    let is_host = host.len() <= MAX_HOST_BYTES
        && host.contains('.')
        && host
            .chars()
            .all(|character| character.is_alphanumeric() || matches!(character, '.' | '-' | '_'));
    is_host.then(|| host.to_lowercase())
}

impl LinkHosts {
    pub(crate) fn scan(&mut self, text: &str) {
        for (index, separator) in text.match_indices("://") {
            if self.hosts.len() >= MAX_HOSTS {
                return;
            }
            if !has_web_scheme(&text[..index]) {
                continue;
            }
            let Some(host) = host_at(&text[index + separator.len()..]) else {
                continue;
            };
            if !self.hosts.contains(&host) {
                self.hosts.push(host);
            }
        }
    }

    pub(crate) fn into_hosts(self) -> Vec<String> {
        self.hosts
    }
}
