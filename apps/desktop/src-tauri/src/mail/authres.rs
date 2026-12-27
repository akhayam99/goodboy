use std::collections::HashSet;

use super::mime::headers::Headers;

const HEADER_NAME: &str = "authentication-results";
const HOP_HEADER: &str = "received";
const MAX_RESULT_HEADERS: usize = 30;
const PUBLIC_SECOND_LABELS: [&str; 7] = ["ac", "co", "com", "edu", "gov", "net", "org"];

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct Verdict {
    pub is_reported: bool,
    pub is_verified: bool,
    pub signed_by: Option<String>,
}

struct Report {
    server: String,
    results: Vec<Vec<String>>,
    is_well_formed: bool,
}

#[derive(Default)]
struct Segment {
    tokens: Vec<String>,
    has_comment: bool,
}

#[derive(Default)]
struct Scan {
    segments: Vec<Segment>,
    current: Segment,
    token: String,
    is_broken: bool,
}

impl Scan {
    fn cut(&mut self) {
        if !self.token.is_empty() {
            self.current.tokens.push(std::mem::take(&mut self.token));
        }
    }

    fn close(&mut self) {
        self.cut();
        self.segments.push(std::mem::take(&mut self.current));
    }
}

fn may_follow_quote(next: Option<&char>) -> bool {
    next.is_none_or(|next| next.is_whitespace() || matches!(next, ';' | '(' | '@' | '.'))
}

fn scan(value: &str) -> Scan {
    let mut scan = Scan::default();
    let mut is_quoted = false;
    let mut is_escaped = false;
    let mut depth = 0u32;
    let mut characters = value.chars().peekable();
    while let Some(character) = characters.next() {
        if is_escaped {
            is_escaped = false;
            if depth == 0 {
                scan.token.push(character);
            }
            continue;
        }
        if character == '\\' && (is_quoted || depth > 0) {
            is_escaped = true;
            continue;
        }
        if depth > 0 {
            match character {
                '(' => depth = depth.saturating_add(1),
                ')' => depth -= 1,
                '"' => scan.is_broken = true,
                _ => {}
            }
            continue;
        }
        if character == '"' {
            let is_opening = !is_quoted;
            let is_misplaced = match is_opening {
                true => !(scan.token.is_empty() || scan.token.ends_with(['=', '.'])),
                false => !may_follow_quote(characters.peek()),
            };
            scan.is_broken = scan.is_broken || is_misplaced;
            is_quoted = is_opening;
            scan.token.push(character);
            continue;
        }
        if is_quoted {
            scan.token.push(character);
            continue;
        }
        match character {
            '(' => {
                depth = 1;
                scan.current.has_comment = true;
                scan.cut();
            }
            ')' => scan.is_broken = true,
            ';' => scan.close(),
            space if space.is_whitespace() => scan.cut(),
            other => scan.token.push(other),
        }
    }
    scan.is_broken = scan.is_broken || is_quoted || is_escaped || depth > 0;
    scan.close();
    scan
}

fn pair_of(token: &str) -> Option<(&str, &str)> {
    token
        .split_once('=')
        .filter(|(key, value)| !key.is_empty() && !value.is_empty())
}

fn method_of(segment: &Segment) -> Option<String> {
    let (method, _) = pair_of(segment.tokens.first()?)?;
    let name = method.split('/').next()?;
    let is_name = !name.is_empty()
        && name
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || character == '-');
    is_name.then(|| name.to_ascii_lowercase())
}

fn is_result_line(segment: &Segment) -> bool {
    if let [only] = segment.tokens.as_slice() {
        if only.eq_ignore_ascii_case("none") {
            return true;
        }
    }
    let Some(method) = method_of(segment) else {
        return false;
    };
    let properties = &segment.tokens[1..];
    if !properties.iter().all(|token| pair_of(token).is_some()) {
        return false;
    }
    let is_spf = method == "spf";
    if is_spf && segment.has_comment && properties.is_empty() {
        return false;
    }
    is_spf
        || !properties
            .iter()
            .filter_map(|token| pair_of(token))
            .any(|(key, _)| {
                key.eq_ignore_ascii_case("smtp.mailfrom") || key.eq_ignore_ascii_case("smtp.helo")
            })
}

fn report_of(value: &[u8]) -> Option<Report> {
    let scanned = scan(&String::from_utf8_lossy(value));
    let is_broken = scanned.is_broken;
    let mut segments = scanned.segments.into_iter();
    let server = segments.next()?.tokens.first()?.to_ascii_lowercase();
    if server.contains('=') {
        return None;
    }
    let results: Vec<Segment> = segments
        .filter(|segment| !segment.tokens.is_empty() || segment.has_comment)
        .collect();
    let spf_lines = results
        .iter()
        .filter(|segment| method_of(segment).as_deref() == Some("spf"))
        .count();
    let is_well_formed = !is_broken && spf_lines <= 1 && results.iter().all(is_result_line);
    Some(Report {
        server: server.trim_end_matches('.').to_string(),
        results: results
            .into_iter()
            .map(|segment| segment.tokens)
            .filter(|tokens| !tokens.is_empty())
            .collect(),
        is_well_formed,
    })
}

fn registrable(host: &str) -> String {
    let labels: Vec<&str> = host.split('.').collect();
    let is_two_part_suffix = labels.len() > 2
        && labels[labels.len() - 1].len() == 2
        && PUBLIC_SECOND_LABELS.contains(&labels[labels.len() - 2]);
    let keep = 2 + usize::from(is_two_part_suffix);
    labels[labels.len().saturating_sub(keep)..].join(".")
}

fn is_under(name: &str, parent: &str) -> bool {
    name == parent
        || name
            .strip_suffix(parent)
            .is_some_and(|head| head.ends_with('.'))
}

fn is_receiver(server: &str, imap_host: &str) -> bool {
    match imap_host {
        "imap.gmail.com" | "imap.googlemail.com" => server == "mx.google.com",
        "imap.mail.me.com" => is_under(server, "icloud.com"),
        other => is_under(server, &registrable(other)),
    }
}

fn always_reports(imap_host: &str) -> bool {
    matches!(
        imap_host,
        "imap.gmail.com" | "imap.googlemail.com" | "imap.mail.me.com"
    )
}

fn report_values<'a>(headers: &'a Headers, imap_host: &str) -> Vec<&'a [u8]> {
    if always_reports(imap_host) {
        return headers.all(HEADER_NAME).take(MAX_RESULT_HEADERS).collect();
    }
    headers
        .entries()
        .take_while(|(name, _)| *name != HOP_HEADER)
        .filter(|(name, _)| *name == HEADER_NAME)
        .map(|(_, value)| value)
        .take(MAX_RESULT_HEADERS)
        .collect()
}

fn is_aligned(domain: &str, from: &str) -> bool {
    domain.contains('.') && from.contains('.') && (is_under(domain, from) || is_under(from, domain))
}

fn property(segment: &[String], name: &str) -> Option<String> {
    segment.iter().skip(1).find_map(|token| {
        let (key, value) = token.split_once('=')?;
        if !key.eq_ignore_ascii_case(name) {
            return None;
        }
        Some(
            value
                .trim_matches('"')
                .trim_end_matches('.')
                .to_ascii_lowercase(),
        )
    })
}

fn is_method(segment: &[String], method: &str) -> bool {
    segment
        .first()
        .and_then(|token| token.split_once('='))
        .is_some_and(|(name, _)| name.eq_ignore_ascii_case(method))
}

fn has_passed(segment: &[String]) -> bool {
    segment
        .first()
        .and_then(|token| token.split_once('='))
        .is_some_and(|(_, result)| result.eq_ignore_ascii_case("pass"))
}

fn has_failed(segment: &[String]) -> bool {
    segment
        .first()
        .and_then(|token| token.split_once('='))
        .is_some_and(|(_, result)| result.eq_ignore_ascii_case("fail"))
}

fn signer_of(segment: &[String]) -> Option<String> {
    property(segment, "header.d").or_else(|| {
        let identity = property(segment, "header.i")?;
        Some(identity.rsplit('@').next()?.to_string())
    })
}

fn trusted_reports(headers: &Headers, imap_host: &str) -> Vec<Report> {
    let mut seen = HashSet::new();
    report_values(headers, imap_host)
        .into_iter()
        .filter_map(report_of)
        .filter(|report| is_receiver(&report.server, imap_host))
        .filter(|report| seen.insert(report.server.clone()))
        .collect()
}

pub(crate) fn verdict_of(headers: &Headers, imap_host: &str, from: &str) -> Verdict {
    if imap_host.is_empty() {
        return Verdict::default();
    }
    let reports = trusted_reports(headers, imap_host);
    let first_reporting = |method: &str| {
        reports.iter().find(|report| {
            report
                .results
                .iter()
                .any(|segment| is_method(segment, method))
        })
    };
    let lines = |report: Option<&Report>, method: &str| -> Vec<Vec<String>> {
        report
            .into_iter()
            .flat_map(|report| report.results.iter())
            .filter(|segment| is_method(segment, method))
            .cloned()
            .collect()
    };
    let dmarc_report = first_reporting("dmarc");
    let dmarc = lines(dmarc_report, "dmarc");
    let is_verified = dmarc_report.is_some_and(|report| report.is_well_formed)
        && dmarc.iter().all(|segment| {
            has_passed(segment)
                && property(segment, "header.from").is_some_and(|domain| is_aligned(&domain, from))
        });
    let signed_by = lines(
        first_reporting("dkim").filter(|report| report.is_well_formed),
        "dkim",
    )
    .iter()
    .filter(|segment| has_passed(segment))
    .filter_map(|segment| signer_of(segment))
    .find(|signer| is_aligned(signer, from));
    Verdict {
        is_reported: is_verified || dmarc.iter().any(|segment| has_failed(segment)),
        is_verified,
        signed_by,
    }
}

#[cfg(test)]
mod tests;
