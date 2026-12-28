use super::html_entity::entity_at;
use super::links::{written_address, LinkHosts};
use super::look::{Facts, Frame, Look};
use super::spans::{Spans, TextSpan, TextSpanKind};
use super::words::is_hidden_mark;

const MAX_DEPTH: usize = 256;
const MAX_ATTRIBUTES: usize = 64;
const MAX_CSS_BYTES: usize = 256 * 1024;
const MAX_LIST_START: usize = 9_999;
const PARAGRAPH: usize = 2;
const TAB: usize = 4;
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
    quotes: usize,
    indent: usize,
    has_quotes: bool,
    is_exact: bool,
    is_marked: bool,
}

impl Page {
    fn break_line(&mut self, count: usize) {
        if self.is_marked {
            return;
        }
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
        let words = since.trim_start_matches(|character| {
            matches!(character, ' ' | '\n') || (self.has_quotes && character == '>')
        });
        place.unit + since.len() - words.len()
    }

    fn add_line(&mut self) {
        self.breaks = (self.breaks + 1).min(PARAGRAPH);
        self.indent = 0;
    }

    fn write_indent(&mut self) {
        (0..self.indent).for_each(|_| self.write(' '));
    }

    fn write_lead(&mut self) {
        for _ in 0..self.quotes {
            self.has_quotes = true;
            self.write('>');
            self.write(' ');
        }
        self.write_indent();
    }

    fn mark(&mut self, mark: &str) {
        self.is_marked = false;
        mark.chars().for_each(|character| self.push(character));
        self.space();
        self.is_marked = true;
    }

    fn push(&mut self, character: char) {
        if is_hidden_mark(character) {
            return;
        }
        if self.is_exact && character == '\n' {
            self.add_line();
            return;
        }
        if character.is_whitespace() || character.is_control() {
            self.space();
            self.indent += match (self.is_exact, character) {
                (false, _) => 0,
                (true, '\t') => TAB,
                (true, _) => 1,
            };
            return;
        }
        let is_new_line = self.text.is_empty() || self.breaks > 0;
        if !self.text.is_empty() {
            (0..self.breaks).for_each(|_| self.write('\n'));
        }
        match is_new_line {
            true => self.write_lead(),
            false if self.indent > 0 => self.write_indent(),
            false if self.has_space => self.write(' '),
            false => {}
        }
        self.indent = 0;
        self.is_marked = false;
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
    css: String,
    look: Option<Look>,
    lists: Vec<Option<usize>>,
    quoted: Vec<usize>,
}

struct Link {
    address: String,
    place: Place,
    has_picture: bool,
}

fn is_title(name: &str) -> bool {
    matches!(name, "h1" | "h2" | "h3" | "h4" | "h5" | "h6")
}

fn attribute<'a>(tag: &Tag<'a>, wanted: &str) -> &'a str {
    tag.attributes
        .iter()
        .find(|(name, _)| name == wanted)
        .map_or("", |(_, value)| *value)
}

fn old_shade(value: &str) -> String {
    let value = decoded(value).trim().to_string();
    let is_bare = value.len() == 6 && value.bytes().all(|byte| byte.is_ascii_hexdigit());
    match is_bare {
        true => format!("#{value}"),
        false => value,
    }
}

fn is_quote(tag: &Tag<'_>) -> bool {
    tag.name == "blockquote"
        && (attribute(tag, "type").eq_ignore_ascii_case("cite")
            || attribute(tag, "class").contains("gmail_quote"))
}

fn is_for_screens(tag: &Tag<'_>) -> bool {
    !attribute(tag, "media")
        .to_ascii_lowercase()
        .contains("print")
}

impl Reader {
    fn looking(css: &str) -> Self {
        Self {
            look: Some(Look::of(css)),
            ..Self::default()
        }
    }

    fn is_unseen(&self) -> bool {
        match &self.look {
            Some(look) => look.is_gone(),
            None => self.hidden_from.is_some(),
        }
    }

    fn can_read(&mut self, character: char) -> bool {
        let is_blank = character.is_whitespace() || is_hidden_mark(character);
        match self.look.as_mut() {
            Some(look) if is_blank => !look.is_gone(),
            Some(look) => look.is_seen(),
            None => self.hidden_from.is_none(),
        }
    }

    fn frame_of(&mut self, tag: &Tag<'_>) -> Option<Frame> {
        let look = self.look.as_mut()?;
        if tag.is_closing {
            return None;
        }
        if tag.attributes.len() >= MAX_ATTRIBUTES {
            look.give_up();
        }
        let ink = match tag.name.as_str() {
            "font" => attribute(tag, "color"),
            "body" => attribute(tag, "text"),
            _ => "",
        };
        let is_hidden = UNSEEN_ELEMENTS.contains(&tag.name.as_str())
            || tag.attributes.iter().any(|(name, _)| name == "hidden");
        Some(look.frame_of(&Facts {
            name: &tag.name,
            id: &decoded(attribute(tag, "id")),
            classes: &decoded(attribute(tag, "class")),
            style: &decoded(attribute(tag, "style")),
            ink: &old_shade(ink),
            ground: &old_shade(attribute(tag, "bgcolor")),
            has_picture_ground: !attribute(tag, "background").is_empty(),
            is_hidden,
        }))
    }

    fn close_what_ends(&mut self, tag: &Tag<'_>) {
        if tag.is_closing || self.look.is_none() {
            return;
        }
        let (ended, walls): (&[&str], &[&str]) = match tag.name.as_str() {
            "li" => (&["li"], &["ul", "ol", "table"]),
            "td" | "th" => (&["td", "th"], &["table"]),
            "tr" => (&["tr"], &["table"]),
            "br" => return,
            name if breaks_of(name) > 0 => (&["p"], &["table", "td", "th"]),
            _ => return,
        };
        let is_met =
            |name: &String| ended.contains(&name.as_str()) || walls.contains(&name.as_str());
        let Some(depth) = self.open.iter().rposition(is_met) else {
            return;
        };
        if ended.contains(&self.open[depth].as_str()) {
            self.close_to(depth);
        }
    }

    fn follow_frame(&mut self, tag: &Tag<'_>, frame: &Frame) {
        if self.is_unseen() || frame.is_gone() {
            return;
        }
        if frame.is_block && breaks_of(&tag.name) == 0 {
            self.page.break_line(1);
        }
        if tag.name == "img" {
            if let Some(link) = self.link.as_mut() {
                link.has_picture = true;
            }
        }
    }

    fn follow_lists(&mut self, tag: &Tag<'_>) {
        if self.look.is_none() {
            return;
        }
        match (tag.name.as_str(), tag.is_closing) {
            ("li", _) => self.page.is_marked = false,
            ("ul" | "ol", true) => {
                self.page.is_marked = false;
                self.lists.pop();
            }
            ("ul", false) if self.lists.len() < MAX_DEPTH => self.lists.push(None),
            ("ol", false) if self.lists.len() < MAX_DEPTH => {
                let first: usize = attribute(tag, "start").trim().parse().unwrap_or(1);
                self.lists.push(Some(first.clamp(1, MAX_LIST_START) - 1));
            }
            ("pre", is_closing) => self.page.is_exact = !is_closing,
            _ => {}
        }
    }

    fn write_mark(&mut self) {
        if self.look.is_none() {
            self.page.push('-');
            self.page.space();
            return;
        }
        let mark = match self.lists.last_mut() {
            Some(Some(number)) => {
                *number += 1;
                format!("{number}.")
            }
            _ => "-".to_string(),
        };
        self.page.mark(&mark);
    }

    fn close_to(&mut self, depth: usize) {
        self.open.truncate(depth);
        self.quoted.retain(|from| *from < depth);
        self.page.quotes = self.quoted.len();
        if let Some(look) = self.look.as_mut() {
            look.close_to(depth);
        }
        if self.hidden_from.is_some_and(|hidden| hidden >= depth) {
            self.hidden_from = None;
        }
    }

    fn write_link(&mut self) {
        let Some(link) = self.link.take() else {
            return;
        };
        let Link { address, place, .. } = link;
        let shown = self.page.text.get(place.byte..).unwrap_or_default().trim();
        let is_empty = shown.is_empty();
        if self.look.is_some() && is_empty && !link.has_picture {
            return;
        }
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

    fn hides(&self, tag: &Tag<'_>, frame: Option<&Frame>) -> bool {
        match &self.look {
            Some(_) => frame.is_some_and(Frame::is_gone),
            None => is_hidden(tag),
        }
    }

    fn mark_title(&mut self, tag: &Tag<'_>, frame: Option<&Frame>) {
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
        if !tag.is_closing && !self.is_unseen() && !self.hides(tag, frame) {
            self.title = Some(self.page.place());
        }
    }

    fn start_link(&mut self, tag: &Tag<'_>, frame: Option<&Frame>) {
        let is_away = self.is_unseen() || self.hides(tag, frame);
        if tag.is_closing || tag.is_self_closing || is_away {
            return;
        }
        let Some((_, href)) = tag.attributes.iter().find(|(name, _)| name == "href") else {
            return;
        };
        self.link = written_address(&decoded(href)).map(|address| Link {
            address,
            place: self.page.place(),
            has_picture: false,
        });
    }

    fn apply(&mut self, tag: &Tag<'_>) {
        self.close_what_ends(tag);
        let frame = self.frame_of(tag);
        if tag.name == "a" {
            self.write_link();
        }
        if let Some(frame) = &frame {
            self.follow_frame(tag, frame);
        }
        if tag.name == "a" {
            self.start_link(tag, frame.as_ref());
        }
        self.mark_title(tag, frame.as_ref());
        self.follow_lists(tag);
        if tag.name == "body" && !tag.is_closing {
            if let Some(head) = self.open.iter().position(|name| name == "head") {
                self.close_to(head);
            }
        }
        if let Some((_, href)) = tag.attributes.iter().find(|(name, _)| name == "href") {
            self.hosts.scan(&decoded(href));
        }
        if !self.is_unseen() {
            if self.look.is_some() && tag.name == "br" {
                self.page.add_line();
            }
            let breaks = breaks_of(&tag.name);
            if breaks > 0 {
                self.page.break_line(breaks);
            }
            if tag.name == "td" || tag.name == "th" {
                self.page.space();
            }
            if tag.name == "li" && !tag.is_closing {
                self.write_mark();
            }
        }
        if tag.is_closing {
            if let Some(depth) = self.open.iter().rposition(|name| *name == tag.name) {
                self.close_to(depth);
            }
            return;
        }
        let is_void = tag.is_self_closing || VOID_ELEMENTS.contains(&tag.name.as_str());
        if is_void {
            return;
        }
        if self.open.len() >= MAX_DEPTH {
            if let Some(look) = self.look.as_mut() {
                look.give_up();
            }
            return;
        }
        if self.hidden_from.is_none() && is_hidden(tag) {
            self.hidden_from = Some(self.open.len());
        }
        if let (Some(look), Some(frame)) = (self.look.as_mut(), frame) {
            look.enter(frame);
            if is_quote(tag) {
                self.quoted.push(self.open.len());
                self.page.quotes = self.quoted.len();
            }
        }
        self.open.push(tag.name.clone());
    }

    fn read(&mut self, html: &str) {
        let mut index = 0;
        while index < html.len() {
            if self.look.as_ref().is_some_and(Look::is_unsure) {
                return;
            }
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
                        let length = end_of_raw(&html[index..], &tag.name);
                        if tag.name == "style" && is_for_screens(&tag) {
                            self.css.push_str(&html[index..index + length]);
                            self.css.push('\n');
                        }
                        index += length;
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
            if self.can_read(character) {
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

fn text_from(mut reader: Reader) -> HtmlText {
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

pub(crate) fn text_of_html(html: &str) -> HtmlText {
    let mut reader = Reader::default();
    reader.read(html);
    text_from(reader)
}

pub(crate) fn seen_text_of_html(html: &str) -> Option<HtmlText> {
    let mut first = Reader::default();
    first.read(html);
    if first.css.len() > MAX_CSS_BYTES {
        return None;
    }
    let mut reader = Reader::looking(&first.css);
    reader.read(html);
    let is_unsure = reader.look.as_ref().is_some_and(Look::is_unsure);
    (!is_unsure).then(|| text_from(reader))
}

#[cfg(test)]
mod tests;
