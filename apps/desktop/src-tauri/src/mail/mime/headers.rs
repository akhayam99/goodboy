use super::words::{decode_words, tidy_line};

const MAX_HEADERS: usize = 1_000;
const MAX_VALUE_BYTES: usize = 32 * 1024;

pub(crate) struct Headers {
    entries: Vec<(String, Vec<u8>)>,
}

fn is_name(name: &[u8]) -> bool {
    !name.is_empty() && name.iter().all(|byte| byte.is_ascii_graphic())
}

fn append(value: &mut Vec<u8>, more: &[u8]) {
    let room = MAX_VALUE_BYTES.saturating_sub(value.len());
    value.extend_from_slice(&more[..more.len().min(room)]);
}

impl Headers {
    pub(crate) fn parse(raw: &[u8]) -> Self {
        let mut entries: Vec<(String, Vec<u8>)> = Vec::new();
        let mut is_open = false;
        for line in raw.split(|byte| *byte == b'\n') {
            let line = line.strip_suffix(b"\r").unwrap_or(line);
            if line.is_empty() {
                break;
            }
            if matches!(line.first(), Some(b' ' | b'\t')) {
                if let (true, Some((_, value))) = (is_open, entries.last_mut()) {
                    append(value, line);
                }
                continue;
            }
            is_open = false;
            if entries.len() >= MAX_HEADERS {
                continue;
            }
            let Some(colon) = line.iter().position(|byte| *byte == b':') else {
                continue;
            };
            let name = line[..colon].trim_ascii_end();
            if !is_name(name) {
                continue;
            }
            let mut value = Vec::new();
            append(&mut value, line[colon + 1..].trim_ascii_start());
            entries.push((String::from_utf8_lossy(name).to_ascii_lowercase(), value));
            is_open = true;
        }
        Self { entries }
    }

    pub(crate) fn entries(&self) -> impl Iterator<Item = (&str, &[u8])> {
        self.entries
            .iter()
            .map(|(name, value)| (name.as_str(), value.as_slice()))
    }

    pub(crate) fn all<'a>(&'a self, name: &'a str) -> impl Iterator<Item = &'a [u8]> + 'a {
        self.entries()
            .filter(move |(found, _)| *found == name)
            .map(|(_, value)| value)
    }

    pub(crate) fn first(&self, name: &str) -> Option<&[u8]> {
        self.entries()
            .find(|(found, _)| *found == name)
            .map(|(_, value)| value)
    }

    pub(crate) fn text(&self, name: &str) -> String {
        self.first(name)
            .map(|value| tidy_line(&decode_words(value)))
            .unwrap_or_default()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folded_headers_join_and_the_body_is_left_alone() {
        let headers = Headers::parse(
            b"Subject: Verbale della\r\n riunione\r\n\tdi gioved=C3=AC\r\nX-One:1\r\nnot a header\r\n stray\r\n\r\nSubject: body\r\n",
        );
        assert_eq!(
            headers.text("subject"),
            "Verbale della riunione di gioved=C3=AC"
        );
        assert_eq!(headers.text("x-one"), "1");
        assert_eq!(headers.all("subject").count(), 1);
    }

    #[test]
    fn a_huge_folded_value_and_a_flood_of_headers_are_cut() {
        let folded = format!("Subject: a\r\n{}", " bbbbbbbbbb\r\n".repeat(20_000));
        let headers = Headers::parse(folded.as_bytes());
        assert_eq!(
            headers.first("subject").map(<[u8]>::len),
            Some(MAX_VALUE_BYTES)
        );
        let flood = "X: 1\r\n".repeat(5_000);
        assert_eq!(
            Headers::parse(flood.as_bytes()).entries().count(),
            MAX_HEADERS
        );
    }
}
