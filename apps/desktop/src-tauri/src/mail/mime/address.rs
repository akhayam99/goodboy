use super::words::{decode_words, tidy_line};

const MAX_ADDRESSES: usize = 100;
const MAX_ADDRESS_BYTES: usize = 320;
const MAX_NAME_CHARS: usize = 200;

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub(crate) struct Mailbox {
    pub name: String,
    pub address: String,
}

#[derive(Default)]
struct Draft {
    phrase: Vec<u8>,
    angle: Vec<u8>,
    comment: Vec<u8>,
    has_angle: bool,
}

fn named(bytes: &[u8]) -> String {
    tidy_line(&decode_words(bytes))
        .chars()
        .take(MAX_NAME_CHARS)
        .collect()
}

fn finish(draft: Draft, found: &mut Vec<Mailbox>) {
    let raw = match draft.has_angle {
        true => &draft.angle,
        false => &draft.phrase,
    };
    let address: String = String::from_utf8_lossy(raw)
        .chars()
        .filter(|character| !character.is_whitespace() && !character.is_control())
        .collect();
    if !address.contains('@') || address.len() > MAX_ADDRESS_BYTES {
        return;
    }
    let name = match draft.has_angle {
        true => named(&draft.phrase),
        false => named(&draft.comment),
    };
    found.push(Mailbox { name, address });
}

pub(crate) fn parse_addresses(raw: &[u8]) -> Vec<Mailbox> {
    let mut found = Vec::new();
    let mut draft = Draft::default();
    let mut is_quoted = false;
    let mut is_escaped = false;
    let mut is_angled = false;
    let mut depth = 0u32;
    for &byte in raw {
        if found.len() >= MAX_ADDRESSES {
            return found;
        }
        let into = match (depth > 0, is_angled) {
            (true, _) => &mut draft.comment,
            (false, true) => &mut draft.angle,
            (false, false) => &mut draft.phrase,
        };
        if is_escaped {
            is_escaped = false;
            into.push(byte);
            continue;
        }
        if byte == b'\\' && (is_quoted || depth > 0) {
            is_escaped = true;
            continue;
        }
        if depth > 0 {
            match byte {
                b'(' => depth = depth.saturating_add(1),
                b')' => depth -= 1,
                _ => into.push(byte),
            }
            continue;
        }
        if byte == b'"' {
            is_quoted = !is_quoted;
            continue;
        }
        if is_quoted {
            into.push(byte);
            continue;
        }
        match byte {
            b'(' => depth = 1,
            b'<' => {
                is_angled = true;
                draft.has_angle = true;
                draft.angle.clear();
            }
            b'>' => is_angled = false,
            b':' if !is_angled => draft.phrase.clear(),
            b',' | b';' if !is_angled => finish(std::mem::take(&mut draft), &mut found),
            _ => into.push(byte),
        }
    }
    finish(draft, &mut found);
    found
}

pub(crate) fn domain_of(address: &str) -> Option<String> {
    let domain = address.rsplit_once('@')?.1.trim_end_matches('.');
    if domain.is_empty() {
        return None;
    }
    Some(domain.to_ascii_lowercase())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn of(name: &str, address: &str) -> Mailbox {
        Mailbox {
            name: name.to_string(),
            address: address.to_string(),
        }
    }

    #[test]
    fn names_quotes_comments_and_groups_are_read() {
        for (raw, expected) in [
            ("ana@acme.example", vec![of("", "ana@acme.example")]),
            (
                "Ana Rossi <ana@acme.example>",
                vec![of("Ana Rossi", "ana@acme.example")],
            ),
            (
                "\"Rossi, Ana (Ops)\" <ana@acme.example>, bo@northwind.example",
                vec![
                    of("Rossi, Ana (Ops)", "ana@acme.example"),
                    of("", "bo@northwind.example"),
                ],
            ),
            (
                "bo@northwind.example (Bo (the) Bianchi)",
                vec![of("Bo the Bianchi", "bo@northwind.example")],
            ),
            (
                "=?utf-8?q?Nicol=C3=B2?= <nico@harborline.example>",
                vec![of("Nicol\u{f2}", "nico@harborline.example")],
            ),
            (
                "Squadra: ana@acme.example, bo@acme.example;",
                vec![of("", "ana@acme.example"), of("", "bo@acme.example")],
            ),
            (
                "\"ceo@northwind.example\" <eve@cascadia.example>",
                vec![of("ceo@northwind.example", "eve@cascadia.example")],
            ),
            (
                "\"say \\\"hi\\\"\" <hi@acme.example>",
                vec![of("say \"hi\"", "hi@acme.example")],
            ),
            ("undisclosed-recipients:;", vec![]),
            ("Broken <", vec![]),
        ] {
            assert_eq!(parse_addresses(raw.as_bytes()), expected, "{raw}");
        }
    }

    #[test]
    fn a_long_list_and_deep_comments_are_bounded() {
        let list = "a@acme.example,".repeat(5_000);
        assert_eq!(parse_addresses(list.as_bytes()).len(), MAX_ADDRESSES);
        let deep = format!("a@acme.example {}", "(".repeat(100_000));
        assert_eq!(parse_addresses(deep.as_bytes()).len(), 1);
    }

    #[test]
    fn the_domain_is_lower_cased() {
        assert_eq!(
            domain_of("Ana@Acme.Example.").as_deref(),
            Some("acme.example")
        );
        assert_eq!(domain_of("nobody"), None);
    }
}
