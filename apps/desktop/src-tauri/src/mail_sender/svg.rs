use std::io::Read;

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use flate2::read::GzDecoder;
use quick_xml::events::{BytesStart, Event};
use quick_xml::Reader;

const MAX_PACKED_CHARS: usize = 128 * 1024;
pub(super) const MAX_SVG_BYTES: usize = 64 * 1024;
const MAX_DEPTH: usize = 64;
const REFUSED_ELEMENTS: &[&str] = &[
    "a",
    "animate",
    "animatecolor",
    "animatemotion",
    "animatetransform",
    "animation",
    "audio",
    "embed",
    "feimage",
    "foreignobject",
    "handler",
    "iframe",
    "image",
    "listener",
    "object",
    "script",
    "set",
    "video",
];
const REFUSED_CSS: &[&str] = &[
    "@import",
    "\\",
    "image(",
    "image-set(",
    "src(",
    "javascript:",
];

pub(super) fn certified_data_url(packed: &str) -> Option<String> {
    let svg = unpack(packed)?;
    if !is_inert_svg(&svg) {
        return None;
    }
    Some(format!(
        "data:image/svg+xml;base64,{}",
        STANDARD.encode(svg.as_bytes())
    ))
}

fn unpack(packed: &str) -> Option<String> {
    if packed.len() > MAX_PACKED_CHARS {
        return None;
    }
    let compressed = STANDARD.decode(packed).ok()?;
    let mut bytes = Vec::new();
    GzDecoder::new(compressed.as_slice())
        .take(MAX_SVG_BYTES as u64 + 1)
        .read_to_end(&mut bytes)
        .ok()?;
    if bytes.len() > MAX_SVG_BYTES {
        return None;
    }
    String::from_utf8(bytes).ok()
}

#[derive(Default)]
struct Scan {
    open: Vec<String>,
    style: String,
    has_root: bool,
}

pub(super) fn is_inert_svg(svg: &str) -> bool {
    let mut reader = Reader::from_str(svg.trim_start_matches('\u{feff}'));
    let mut scan = Scan::default();
    loop {
        let Ok(event) = reader.read_event() else {
            return false;
        };
        if matches!(event, Event::Eof) {
            return scan.has_root && scan.open.is_empty() && is_inert_css(&scan.style);
        }
        if scan.accept(event).is_none() {
            return false;
        }
    }
}

impl Scan {
    fn accept(&mut self, event: Event) -> Option<()> {
        match event {
            Event::Start(element) => {
                let name = self.element(&element)?;
                self.open.push(name);
                (self.open.len() <= MAX_DEPTH).then_some(())
            }
            Event::Empty(element) => self.element(&element).map(|_| ()),
            Event::End(_) => self.open.pop().map(|_| ()),
            Event::Text(text) => self.text(std::str::from_utf8(&text).ok()?),
            Event::CData(data) => self.text(std::str::from_utf8(&data).ok()?),
            Event::GeneralRef(reference) => {
                let character = match reference.resolve_char_ref().ok()? {
                    Some(character) => character,
                    None => predefined(&reference)?,
                };
                self.text(character.encode_utf8(&mut [0; 4]))
            }
            Event::Decl(declaration) => match declaration.encoding() {
                None => Some(()),
                Some(Ok(encoding)) => encoding.eq_ignore_ascii_case(b"utf-8").then_some(()),
                Some(Err(_)) => None,
            },
            Event::Comment(_) => Some(()),
            Event::PI(_) | Event::DocType(_) | Event::Eof => None,
        }
    }

    fn element(&mut self, element: &BytesStart) -> Option<String> {
        let full = std::str::from_utf8(element.name().into_inner())
            .ok()?
            .to_ascii_lowercase();
        let name = local_name(&full);
        if self.open.is_empty() {
            if self.has_root || full != "svg" {
                return None;
            }
            self.has_root = true;
        }
        if REFUSED_ELEMENTS.contains(&name) {
            return None;
        }
        for attribute in element.attributes() {
            let attribute = attribute.ok()?;
            let key = std::str::from_utf8(attribute.key.into_inner())
                .ok()?
                .to_ascii_lowercase();
            let value = attribute.unescape_value().ok()?;
            if !is_inert_attribute(local_name(&key), &value) {
                return None;
            }
        }
        Some(name.to_string())
    }

    fn text(&mut self, text: &str) -> Option<()> {
        let Some(parent) = self.open.last() else {
            return text.trim().is_empty().then_some(());
        };
        if parent == "style" {
            self.style.push_str(text);
        }
        Some(())
    }
}

fn local_name(name: &str) -> &str {
    name.rsplit(':').next().unwrap_or(name)
}

fn predefined(reference: &[u8]) -> Option<char> {
    match reference {
        b"amp" => Some('&'),
        b"lt" => Some('<'),
        b"gt" => Some('>'),
        b"quot" => Some('"'),
        b"apos" => Some('\''),
        _ => None,
    }
}

fn is_inert_attribute(name: &str, value: &str) -> bool {
    if name.starts_with("on") || name == "src" || name == "base" {
        return false;
    }
    if name == "href" {
        return value.starts_with('#');
    }
    is_inert_css(value)
}

fn is_inert_css(value: &str) -> bool {
    let lowered = value.to_ascii_lowercase();
    if REFUSED_CSS.iter().any(|refused| lowered.contains(refused)) {
        return false;
    }
    lowered.match_indices("url(").all(|(index, found)| {
        lowered[index + found.len()..]
            .trim_start_matches(|character: char| {
                character.is_whitespace() || character == '"' || character == '\''
            })
            .starts_with('#')
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::mail_sender::tests::packed;

    const PLAIN: &str = r##"<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" version="1.2" baseProfile="tiny-ps" viewBox="0 0 8 8"><title>Acme &amp; co</title><defs><linearGradient id="g"><stop offset="0"/></linearGradient></defs><style>.a{fill:url(#g)}</style><use href="#g"/><path class="a" fill="url( '#g' )" d="M0 0h8v8z"/></svg>"##;

    fn around(inner: &str) -> String {
        format!("<svg xmlns=\"http://www.w3.org/2000/svg\">{inner}</svg>")
    }

    #[test]
    fn a_plain_mark_is_accepted() {
        assert!(is_inert_svg(PLAIN));
        let url = certified_data_url(&packed(PLAIN.as_bytes())).unwrap();
        assert!(url.starts_with("data:image/svg+xml;base64,"));
    }

    #[test]
    fn anything_that_runs_or_loads_is_refused() {
        for inner in [
            "<script>alert(1)</script>",
            "<SCRIPT/>",
            "<x:script xmlns:x=\"http://www.w3.org/2000/svg\"/>",
            "<foreignObject/>",
            "<image href=\"#a\"/>",
            "<animate attributeName=\"href\"/>",
            "<use href=\"https://acme.example/a.svg#b\"/>",
            "<use xlink:href=\"data:image/svg+xml;base64,AA==\"/>",
            "<g onload=\"x()\"/>",
            "<g xml:base=\"https://acme.example/\"/>",
            "<g fill=\"url(https://acme.example/a)\"/>",
            "<g fill=\"&#117;rl(https://acme.example/a)\"/>",
            "<style>@import 'https://acme.example/a.css';</style>",
            "<style><![CDATA[a{fill:url(//acme.example/a)}]]></style>",
            "<style>a{fill:u&#114;l(//acme.example/a)}</style>",
            "<style>a{fill:\\75 rl(//acme.example/a)}</style>",
            "<g style=\"background:image-set('//acme.example/a' 1x)\"/>",
            "<g fill=\"&unknown;\"/>",
            "<title>&unknown;</title>",
        ] {
            assert!(!is_inert_svg(&around(inner)), "accepted {inner}");
        }
    }

    #[test]
    fn anything_that_is_not_one_svg_document_is_refused() {
        for document in [
            "",
            "plain text",
            "<html></html>",
            "<svg>",
            "<svg></g>",
            "<svg/><svg/>",
            "<svg/>tail",
            "<!DOCTYPE svg [<!ENTITY a \"b\">]><svg/>",
            "<?xml-stylesheet href=\"a.css\"?><svg/>",
            "<?xml version=\"1.0\" encoding=\"utf-7\"?><svg/>",
        ] {
            assert!(!is_inert_svg(document), "accepted {document}");
        }
        assert!(!is_inert_svg(&around(&"<g>".repeat(70))));
    }

    #[test]
    fn a_bomb_and_a_damaged_stream_are_refused() {
        let huge = around(&" ".repeat(8 * 1024 * 1024));
        assert!(certified_data_url(&packed(huge.as_bytes())).is_none());
        assert!(certified_data_url(&STANDARD.encode(PLAIN)).is_none());
        assert!(certified_data_url("not base64 at all").is_none());
        assert!(certified_data_url(&"A".repeat(MAX_PACKED_CHARS + 4)).is_none());
        assert!(certified_data_url(&packed(&[0xff, 0xfe, 0x00])).is_none());
    }
}
