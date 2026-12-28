use crate::mail::imap::bodystructure::Leaf;

const MAX_PARTS: usize = 100;
const MAX_PARAMS: usize = 64;
const MAX_NESTING: usize = 16;
const MAX_BOUNDARY_BYTES: usize = 200;

pub(crate) struct Part {
    pub leaf: Leaf,
    pub bytes: Vec<u8>,
}

struct Labelled {
    word: String,
    params: Vec<(String, Vec<u8>)>,
}

fn pieces(value: &[u8]) -> Vec<Vec<u8>> {
    let mut found = vec![Vec::new()];
    let (mut is_quoted, mut is_escaped) = (false, false);
    for &byte in value {
        let is_plain = is_escaped || !matches!(byte, b'"' | b'\\' | b';');
        let is_inside = is_quoted && byte == b';';
        if is_plain || is_inside {
            is_escaped = false;
            if let Some(last) = found.last_mut() {
                last.push(byte);
            }
            continue;
        }
        match byte {
            b'"' => is_quoted = !is_quoted,
            b'\\' if is_quoted => is_escaped = true,
            b'\\' => {}
            _ => found.push(Vec::new()),
        }
    }
    found
}

fn labelled(value: &[u8]) -> Labelled {
    let mut found = pieces(value).into_iter();
    let word = found.next().unwrap_or_default();
    let params = found
        .take(MAX_PARAMS)
        .filter_map(|piece| {
            let at = piece.iter().position(|byte| *byte == b'=')?;
            let name = String::from_utf8_lossy(piece[..at].trim_ascii()).to_ascii_lowercase();
            (!name.is_empty()).then(|| (name, piece[at + 1..].trim_ascii().to_vec()))
        })
        .collect();
    Labelled {
        word: String::from_utf8_lossy(word.trim_ascii()).to_ascii_lowercase(),
        params,
    }
}

fn split_head(raw: &[u8]) -> (&[u8], &[u8]) {
    let mut start = 0;
    for line in raw.split_inclusive(|byte| *byte == b'\n') {
        let end = start + line.len();
        if line.trim_ascii().is_empty() {
            return (&raw[..start], &raw[end..]);
        }
        start = end;
    }
    (raw, &[])
}

fn sections<'a>(body: &'a [u8], boundary: &[u8]) -> Vec<&'a [u8]> {
    let mut found = Vec::new();
    let mut open: Option<usize> = None;
    let mut start = 0;
    for line in body.split_inclusive(|byte| *byte == b'\n') {
        let at = start;
        start += line.len();
        let Some(rest) = line
            .strip_prefix(b"--")
            .and_then(|rest| rest.strip_prefix(boundary))
        else {
            continue;
        };
        let rest = rest.trim_ascii();
        if !matches!(rest, b"" | b"--") {
            continue;
        }
        if let Some(from) = open.take() {
            let part = &body[from..at.max(from)];
            let part = part.strip_suffix(b"\n").unwrap_or(part);
            found.push(part.strip_suffix(b"\r").unwrap_or(part));
        }
        if rest == b"--" || found.len() >= MAX_PARTS {
            return found;
        }
        open = Some(start);
    }
    if let Some(from) = open {
        found.push(&body[from..]);
    }
    found
}

fn leaf_of(headers: &super::headers::Headers, spot: &Spot<'_>, body: &[u8]) -> Leaf {
    let kind = labelled(headers.first("content-type").unwrap_or(b"text/plain"));
    let disposition = labelled(headers.first("content-disposition").unwrap_or_default());
    let encoding = headers
        .first("content-transfer-encoding")
        .map(|value| labelled(value).word)
        .unwrap_or_default();
    let is_raw = matches!(encoding.as_str(), "" | "7bit" | "8bit" | "binary");
    let mut params = kind.params;
    if is_raw && !body.is_ascii() {
        params.retain(|(name, _)| name != "charset");
        params.push(("charset".to_string(), b"utf-8".to_vec()));
    }
    let mime_type = match kind.word.contains('/') {
        true => kind.word,
        false => "text/plain".to_string(),
    };
    let section = match spot.section {
        "" => "1",
        section => section,
    };
    Leaf {
        section: section.to_string(),
        mime_type,
        params,
        encoding,
        size: body.len() as u64,
        is_attached: disposition.word == "attachment",
        disposition_params: disposition.params,
        version_of: spot.version_of.map(str::to_string),
    }
}

#[derive(Clone, Copy)]
struct Spot<'a> {
    section: &'a str,
    version_of: Option<&'a str>,
    depth: usize,
}

fn walk(raw: &[u8], spot: Spot<'_>, found: &mut Vec<Part>) {
    if spot.depth > MAX_NESTING || found.len() >= MAX_PARTS {
        return;
    }
    let (head, body) = split_head(raw);
    let headers = super::headers::Headers::parse(head);
    let kind = labelled(headers.first("content-type").unwrap_or_default());
    let boundary = kind
        .params
        .iter()
        .find(|(name, _)| name == "boundary")
        .map(|(_, value)| value.as_slice())
        .filter(|value| !value.is_empty() && value.len() <= MAX_BOUNDARY_BYTES);
    if let (true, Some(boundary)) = (kind.word.starts_with("multipart/"), boundary) {
        let version_of = match kind.word.as_str() {
            "multipart/alternative" => Some(spot.section),
            _ => spot.version_of,
        };
        for (index, part) in sections(body, boundary).into_iter().enumerate() {
            let section = match spot.section {
                "" => format!("{}", index + 1),
                section => format!("{section}.{}", index + 1),
            };
            let inner = Spot {
                section: &section,
                version_of,
                depth: spot.depth + 1,
            };
            walk(part, inner, found);
        }
        return;
    }
    found.push(Part {
        leaf: leaf_of(&headers, &spot, body),
        bytes: body.to_vec(),
    });
}

pub(crate) fn parts_of(raw: &[u8]) -> (&[u8], Vec<Part>) {
    let mut found = Vec::new();
    let whole = Spot {
        section: "",
        version_of: None,
        depth: 0,
    };
    walk(raw, whole, &mut found);
    (split_head(raw).0, found)
}

#[cfg(test)]
mod tests;
