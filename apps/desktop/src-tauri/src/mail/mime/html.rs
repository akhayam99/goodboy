use super::html_entity::entity_at;
use super::links::{written_address, LinkHosts};
use super::spans::{Spans, TextSpan, TextSpanKind};
use super::words::is_hidden_mark;

const MAX_DEPTH: usize = 256;
const MAX_ATTRIBUTES: usize = 64;
const RAW_ELEMENTS: [&str; 6] = ["script", "style", "title", "textarea", "noscript", "xmp"];
const UNSEEN_ELEMENTS: [&str; 6] = ["head", "template", "svg", "object", "iframe", "select"];
const VOID_ELEMENTS: [&str; 14] = [
    "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track",
    "wbr", "param",
];

#[derive(Clone, Copy)]
struct Place {
    byte: usize,
    unit: usize,
}

#[derive(Default)]
struct Page {
    text: String,
    units: usize,
    breaks: usize,
    has_space: bool,
}

impl Page {
    fn break_line(&mut self, count: usize) {
        self.breaks = self.breaks.max(count);
    }

    fn space(&mut self) {
        self.has_space = true;
    }

    fn write(&mut self, character: char) {
        self.units += character.len_utf16();
        self.text.push(character);
    }

    fn place(&self) -> Place {
        Place {
            byte: self.text.len(),
            unit: self.units,
        }
    }

    fn start_after(&self, place: Place) -> usize {
        let since = self.text.get(place.byte..).unwrap_or_default();
        place.unit + since.len() - since.trim_start_matches([' ', '\n']).len()
    }

    fn push(&mut self, character: char) {
        if is_hidden_mark(character) {
            return;
        }
        if character.is_whitespace() || character.is_control() {
            self.space();
            return;
        }
        if !self.text.is_empty() {
            match self.breaks {
                0 if self.has_space => self.write(' '),
                0 => {}
                count => (0..count).for_each(|_| self.write('\n')),
            }
        }
        self.breaks = 0;
        self.has_space = false;
        self.write(character);
    }
}

struct Tag<'a> {
    name: String,
    is_closing: bool,
    is_self_closing: bool,
    attributes: Vec<(String, &'a str)>,
    length: usize,
}

fn skip_while(bytes: &[u8], from: usize, keep: impl Fn(u8) -> bool) -> usize {
    bytes[from..]
        .iter()
        .position(|byte| !keep(*byte))
        .map_or(bytes.len(), |offset| from + offset)
}

fn tag_at(rest: &str) -> Option<Tag<'_>> {
    let bytes = rest.as_bytes();
    let is_closing = bytes.get(1) == Some(&b'/');
    let start = 1 + usize::from(is_closing);
    if !bytes.get(start)?.is_ascii_alphabetic() {
        return None;
    }
    let mut index = skip_while(bytes, start, |byte| {
        !byte.is_ascii_whitespace() && byte != b'/' && byte != b'>'
    });
    let name = rest[start..index].to_ascii_lowercase();
    let mut attributes = Vec::new();
    let mut is_self_closing = false;
    loop {
        index = skip_while(bytes, index, |byte| byte.is_ascii_whitespace());
        let Some(&byte) = bytes.get(index) else {
            break;
        };
        if byte == b'>' {
            index += 1;
            break;
        }
        if byte == b'/' {
            is_self_closing = true;
            index += 1;
            continue;
        }
        is_self_closing = false;
        let name_end = skip_while(bytes, index + 1, |next| {
            !next.is_ascii_whitespace() && !matches!(next, b'=' | b'>' | b'/')
        });
        let attribute = rest.get(index..name_end).unwrap_or_default();
        index = skip_while(bytes, name_end, |next| next.is_ascii_whitespace());
        let mut value = "";
        if bytes.get(index) == Some(&b'=') {
            index = skip_while(bytes, index + 1, |next| next.is_ascii_whitespace());
            let quote = bytes
                .get(index)
                .copied()
                .filter(|next| matches!(next, b'"' | b'\''));
            let value_start = index + usize::from(quote.is_some());
            let value_end = skip_while(bytes, value_start, |next| match quote {
                Some(quote) => next != quote,
                None => !next.is_ascii_whitespace() && next != b'>',
            });
            value = rest.get(value_start..value_end).unwrap_or_default();
            index = (value_end + usize::from(quote.is_some())).min(bytes.len());
        }
        if attributes.len() < MAX_ATTRIBUTES {
            attributes.push((attribute.to_ascii_lowercase(), value));
        }
    }
    Some(Tag {
        name,
        is_closing,
        is_self_closing,
        attributes,
        length: index,
    })
}

fn is_hiding_style(style: &str) -> bool {
    let tight: String = style
        .chars()
        .filter(|character| !character.is_whitespace())
        .collect::<String>()
        .to_ascii_lowercase();
    tight.split(';').any(|declaration| {
        let declaration = declaration.trim_end_matches("!important");
        matches!(
            declaration,
            "display:none"
                | "visibility:hidden"
                | "opacity:0"
                | "font-size:0"
                | "font-size:0px"
                | "max-height:0"
                | "max-height:0px"
                | "mso-hide:all"
        )
    })
}

fn is_hidden(tag: &Tag<'_>) -> bool {
    UNSEEN_ELEMENTS.contains(&tag.name.as_str())
        || tag
            .attributes
            .iter()
            .any(|(name, value)| name == "hidden" || (name == "style" && is_hiding_style(value)))
}

fn breaks_of(name: &str) -> usize {
    match name {
        "p" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "blockquote" | "table" | "ul" | "ol" => 2,
        "br" | "div" | "tr" | "li" | "hr" | "section" | "article" | "header" | "footer"
        | "center" | "pre" => 1,
        _ => 0,
    }
}

fn end_of_raw(rest: &str, name: &str) -> usize {
    let bytes = rest.as_bytes();
    let wanted = format!("</{name}");
    bytes
        .windows(wanted.len())
        .position(|window| window.eq_ignore_ascii_case(wanted.as_bytes()))
        .unwrap_or(bytes.len())
}

fn end_after(rest: &str, needle: &str) -> usize {
    rest.find(needle)
        .map_or(rest.len(), |index| index + needle.len())
}

#[derive(Default)]
struct Reader {
    page: Page,
    hosts: LinkHosts,
    open: Vec<String>,
    hidden_from: Option<usize>,
    link: Option<Link>,
    title: Option<Place>,
    spans: Spans,
}

struct Link {
    address: String,
    place: Place,
}

fn is_title(name: &str) -> bool {
    matches!(name, "h1" | "h2" | "h3" | "h4" | "h5" | "h6")
}

impl Reader {
    fn is_unseen(&self) -> bool {
        self.hidden_from.is_some()
    }

    fn close_to(&mut self, depth: usize) {
        self.open.truncate(depth);
        if self.hidden_from.is_some_and(|hidden| hidden >= depth) {
            self.hidden_from = None;
        }
    }

    fn write_link(&mut self) {
        let Some(Link { address, place }) = self.link.take() else {
            return;
        };
        let shown = self.page.text.get(place.byte..).unwrap_or_default().trim();
        let is_empty = shown.is_empty();
        let from = self.page.start_after(place);
        let to = self.page.units;
        if shown.trim_end_matches('/') == address.trim_end_matches('/') {
            self.keep_span(TextSpanKind::Link, from, to, to);
            return;
        }
        self.page.space();
        self.page.push('(');
        let (from, to) = match is_empty {
            true => (self.page.units - 1, self.page.units - 1),
            false => (from, to),
        };
        address
            .chars()
            .for_each(|character| self.page.push(character));
        self.page.push(')');
        self.keep_span(TextSpanKind::Link, from, to, self.page.units);
    }

    fn keep_span(&mut self, kind: TextSpanKind, from: usize, to: usize, end: usize) {
        self.spans.keep(TextSpan {
            kind,
            from,
            to,
            end,
        });
    }

    fn mark_title(&mut self, tag: &Tag<'_>) {
        if !is_title(&tag.name) {
            return;
        }
        if let Some(place) = self.title.take() {
            let from = self.page.start_after(place);
            let to = self.page.units;
            if from < to {
                self.keep_span(TextSpanKind::Title, from, to, to);
            }
        }
        if !tag.is_closing && !self.is_unseen() && !is_hidden(tag) {
            self.title = Some(self.page.place());
        }
    }

    fn start_link(&mut self, tag: &Tag<'_>) {
        if tag.is_closing || tag.is_self_closing || self.is_unseen() || is_hidden(tag) {
            return;
        }
        let Some((_, href)) = tag.attributes.iter().find(|(name, _)| name == "href") else {
            return;
        };
        self.link = written_address(&decoded(href)).map(|address| Link {
            address,
            place: self.page.place(),
        });
    }

    fn apply(&mut self, tag: &Tag<'_>) {
        if tag.name == "a" {
            self.write_link();
            self.start_link(tag);
        }
        self.mark_title(tag);
        if tag.name == "body" && !tag.is_closing {
            if let Some(head) = self.open.iter().position(|name| name == "head") {
                self.close_to(head);
            }
        }
        if let Some((_, href)) = tag.attributes.iter().find(|(name, _)| name == "href") {
            self.hosts.scan(&decoded(href));
        }
        if !self.is_unseen() {
            let breaks = breaks_of(&tag.name);
            if breaks > 0 {
                self.page.break_line(breaks);
            }
            if tag.name == "td" || tag.name == "th" {
                self.page.space();
            }
            if tag.name == "li" && !tag.is_closing {
                self.page.push('-');
                self.page.space();
            }
        }
        if tag.is_closing {
            if let Some(depth) = self.open.iter().rposition(|name| *name == tag.name) {
                self.close_to(depth);
            }
            return;
        }
        let is_void = tag.is_self_closing || VOID_ELEMENTS.contains(&tag.name.as_str());
        if is_void || self.open.len() >= MAX_DEPTH {
            return;
        }
        if self.hidden_from.is_none() && is_hidden(tag) {
            self.hidden_from = Some(self.open.len());
        }
        self.open.push(tag.name.clone());
    }

    fn read(&mut self, html: &str) {
        let mut index = 0;
        while index < html.len() {
            let rest = &html[index..];
            if let Some(comment) = rest.strip_prefix("<!--") {
                index += 4 + end_after(comment, "-->");
                continue;
            }
            if rest.starts_with("<!") || rest.starts_with("<?") {
                index += end_after(rest, ">");
                continue;
            }
            if rest.starts_with('<') {
                if let Some(tag) = tag_at(rest) {
                    index += tag.length;
                    self.apply(&tag);
                    let is_raw = !tag.is_closing && !tag.is_self_closing;
                    if is_raw && RAW_ELEMENTS.contains(&tag.name.as_str()) {
                        index += end_of_raw(&html[index..], &tag.name);
                    }
                    continue;
                }
            }
            let (character, length) = match entity_at(rest) {
                Some(found) => found,
                None => match rest.chars().next() {
                    Some(character) => (character, character.len_utf8()),
                    None => break,
                },
            };
            index += length;
            if !self.is_unseen() {
                self.page.push(character);
            }
        }
    }
}

fn decoded(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    let mut index = 0;
    while index < value.len() {
        let rest = &value[index..];
        let (character, length) = match entity_at(rest) {
            Some(found) => found,
            None => match rest.chars().next() {
                Some(character) => (character, character.len_utf8()),
                None => break,
            },
        };
        out.push(character);
        index += length;
    }
    out
}

pub(crate) struct HtmlText {
    pub text: String,
    pub hosts: LinkHosts,
    pub spans: Vec<TextSpan>,
}

pub(crate) fn text_of_html(html: &str) -> HtmlText {
    let mut reader = Reader::default();
    reader.read(html);
    reader.write_link();
    let Reader {
        page,
        mut hosts,
        spans,
        ..
    } = reader;
    hosts.scan(&page.text);
    HtmlText {
        text: page.text,
        hosts,
        spans: spans.into_sorted(),
    }
}

#[cfg(test)]
mod tests;
