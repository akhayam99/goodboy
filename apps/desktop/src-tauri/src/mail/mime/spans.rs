use serde::Serialize;

const MAX_SPANS: usize = 2_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum TextSpanKind {
    Link,
    Title,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub(crate) struct TextSpan {
    pub kind: TextSpanKind,
    pub from: usize,
    pub to: usize,
    pub end: usize,
}

#[derive(Default)]
pub(crate) struct Spans {
    kept: Vec<TextSpan>,
}

impl Spans {
    pub(crate) fn keep(&mut self, span: TextSpan) {
        if self.kept.len() < MAX_SPANS {
            self.kept.push(span);
        }
    }

    pub(crate) fn into_sorted(mut self) -> Vec<TextSpan> {
        self.kept.sort_by_key(|span| span.from);
        self.kept
    }
}

pub(crate) fn spans_within(mut spans: Vec<TextSpan>, text: &str) -> Vec<TextSpan> {
    let units = text.encode_utf16().count();
    spans.retain(|span| span.end <= units);
    spans
}
