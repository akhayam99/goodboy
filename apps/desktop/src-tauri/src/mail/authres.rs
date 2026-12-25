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
}

fn segments_of(value: &str) -> Vec<Vec<String>> {
    let mut segments = Vec::new();
    let mut tokens = Vec::new();
    let mut token = String::new();
    let mut is_quoted = false;
    let mut is_escaped = false;
    let mut depth = 0u32;
    let cut = |token: &mut String, tokens: &mut Vec<String>| {
        if !token.is_empty() {
            tokens.push(std::mem::take(token));
        }
    };
    for character in value.chars() {
        if is_escaped {
            is_escaped = false;
            if depth == 0 {
                token.push(character);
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
                _ => {}
            }
            continue;
        }
        if character == '"' {
            is_quoted = !is_quoted;
            token.push(character);
            continue;
        }
        if is_quoted {
            token.push(character);
            continue;
        }
        match character {
            '(' => {
                depth = 1;
                cut(&mut token, &mut tokens);
            }
            ';' => {
                cut(&mut token, &mut tokens);
                segments.push(std::mem::take(&mut tokens));
            }
            space if space.is_whitespace() => cut(&mut token, &mut tokens),
            other => token.push(other),
        }
    }
    cut(&mut token, &mut tokens);
    segments.push(tokens);
    segments
}

fn report_of(value: &[u8]) -> Option<Report> {
    let mut segments = segments_of(&String::from_utf8_lossy(value)).into_iter();
    let server = segments.next()?.first()?.to_ascii_lowercase();
    if server.contains('=') {
        return None;
    }
    Some(Report {
        server: server.trim_end_matches('.').to_string(),
        results: segments.filter(|segment| !segment.is_empty()).collect(),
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
    let reports = trusted_reports(headers, imap_host);
    let first_reporting = |method: &str| {
        reports
            .iter()
            .find(|report| {
                report
                    .results
                    .iter()
                    .any(|segment| is_method(segment, method))
            })
            .into_iter()
            .flat_map(|report| report.results.iter())
            .filter(move |segment| is_method(segment, method))
            .collect::<Vec<_>>()
    };
    let dmarc = first_reporting("dmarc");
    let is_verified = !dmarc.is_empty()
        && dmarc.iter().all(|segment| {
            has_passed(segment)
                && property(segment, "header.from").is_some_and(|domain| is_aligned(&domain, from))
        });
    let signed_by = first_reporting("dkim")
        .into_iter()
        .filter(|segment| has_passed(segment))
        .filter_map(|segment| signer_of(segment))
        .find(|signer| is_aligned(signer, from));
    Verdict {
        is_reported: !dmarc.is_empty(),
        is_verified,
        signed_by,
    }
}

#[cfg(test)]
mod tests;
