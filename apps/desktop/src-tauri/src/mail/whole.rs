use super::imap::bodystructure::Leaf;
use super::message::{body_text, clip, decoded_body, is_partial};
use super::mime::html::seen_text_of_html;
use super::mime::spans::spans_within;
use super::wire::{MailText, MailWhole};

const LEAST_SHARE: usize = 2;

pub(crate) struct Body<'a> {
    pub leaf: &'a Leaf,
    pub bytes: &'a [u8],
}

fn letters_of(text: &str) -> usize {
    text.split_whitespace()
        .filter(|word| !word.contains("://"))
        .flat_map(str::chars)
        .filter(|character| character.is_alphanumeric())
        .count()
}

fn is_same_reading(plain: &str, formatted: &MailText) -> bool {
    let has_spans = formatted
        .spans
        .as_ref()
        .is_some_and(|spans| !spans.is_empty());
    let lines = |text: &str| -> Vec<String> {
        text.trim()
            .lines()
            .map(|line| line.trim_end().to_string())
            .collect()
    };
    !has_spans && lines(plain) == lines(&formatted.text)
}

pub(crate) fn whole_of(
    body: &Body<'_>,
    formatted: Option<Body<'_>>,
    max_bytes: usize,
) -> MailWhole {
    let plain = body_text(body.leaf, body.bytes, max_bytes);
    let mut link_hosts = plain.hosts.clone();
    let text = MailText::from(plain);
    let mut undrawn = None;
    let seen = formatted.and_then(|part| {
        let page = seen_text_of_html(&decoded_body(part.leaf, part.bytes))?;
        let (seen, is_clipped) = clip(page.text, max_bytes);
        let found = MailText {
            spans: Some(spans_within(page.spans, &seen)),
            text: seen,
            is_text_cut: is_clipped || is_partial(part.leaf, part.bytes),
        };
        let (own, plain) = (letters_of(&found.text), letters_of(&text.text));
        let is_poorer = own == 0 || own * LEAST_SHARE < plain;
        let is_more_cut = found.is_text_cut && !text.is_text_cut;
        if is_same_reading(&text.text, &found) {
            return None;
        }
        if is_poorer || is_more_cut {
            undrawn = Some(found.text).filter(|text| !text.trim().is_empty());
            return None;
        }
        Some((found, page.hosts.into_hosts()))
    });
    let formatted = seen.map(|(found, hosts)| {
        for host in hosts {
            if !link_hosts.contains(&host) {
                link_hosts.push(host);
            }
        }
        found
    });
    MailWhole {
        text,
        formatted,
        undrawn,
        link_hosts,
    }
}

#[cfg(test)]
mod tests;
