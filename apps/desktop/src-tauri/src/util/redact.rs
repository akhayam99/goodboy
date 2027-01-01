use regex::Regex;
use std::sync::OnceLock;

pub(crate) const MASK: &str = "***";

pub(crate) const SECRET_FLAGS: [&str; 7] = [
    "--token",
    "--password",
    "--secret",
    "--api-key",
    "--apikey",
    "--access-token",
    "--auth-token",
];

const OPAQUE_PATTERNS: [&str; 20] = [
    r"\bghs_[A-Za-z0-9]{1,40}_ey[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}",
    r"\bgh[pousr]_[A-Za-z0-9]{16,}",
    r"\bgithub_pat_[A-Za-z0-9_]{20,}",
    r"\bxox[abceprs]-[A-Za-z0-9-]{10,}",
    r"\bxoxd-[A-Za-z0-9%+/=_-]{10,}",
    r"\bxwfp-[A-Za-z0-9-]{10,}",
    r"\bxapp-[0-9]-[A-Za-z0-9-]{10,}",
    r"\bsk-[A-Za-z0-9_-]{16,}",
    r"\bglpat-[A-Za-z0-9_-]{16,}",
    r"\blin_(?:api|oauth)_[A-Za-z0-9]{16,}",
    r"\bsntrys_[A-Za-z0-9+/=_-]{16,}",
    r"\bsntryu_[A-Za-z0-9]{16,}",
    r"\bATATT[A-Za-z0-9_=+/-]{20,}",
    r"\bATBB[A-Za-z0-9_=+/-]{16,}",
    r"\bey[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}",
    r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b",
    r"\bAIza[A-Za-z0-9_-]{30,}",
    r"\bya29\.[A-Za-z0-9_-]{20,}",
    r"\bnpm_[A-Za-z0-9]{30,}",
    r"\b[rs]k_live_[A-Za-z0-9]{16,}",
];

const PRIVATE_KEY_PATTERN: &str = r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[A-Za-z0-9+/=\s]*(?:-----END [A-Z0-9 ]*PRIVATE KEY-----)?";

const URL_USERINFO_PATTERN: &str = r"([A-Za-z][A-Za-z0-9+.\-]*://)[^/@\s]+@";

const BEARER_PATTERN: &str = r#"(?i)\b(bearer)(\s+)[^\s"',;&]+"#;

const SECRET_LABELS: &str = r"authorization|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|secret[_-]?(?:access[_-]?)?key|password|passwd|\bpwd|secret";

const SECRET_VALUE: &str = r#"\\"(?:[^"\\\n]|\\\\\\"|\\[^"\n])*\\"|\\"[^\s"',;&\\]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|[^\s"',;&\[{][^\s"',;&]*"#;

const MIN_LOOSE_VALUE: usize = 6;

const HOME_PATH_PATTERN: &str = r"(?:/Users|/home)/[^/\s:]+";

const HOME_MASK: &str = "~";

fn compiled(source: &str) -> Regex {
    Regex::new(source).expect("redaction pattern compiles")
}

fn opaque() -> &'static [Regex] {
    static OPAQUE: OnceLock<Vec<Regex>> = OnceLock::new();
    OPAQUE.get_or_init(|| {
        OPAQUE_PATTERNS
            .iter()
            .map(|source| compiled(source))
            .collect()
    })
}

fn private_key() -> &'static Regex {
    static KEY: OnceLock<Regex> = OnceLock::new();
    KEY.get_or_init(|| compiled(PRIVATE_KEY_PATTERN))
}

fn url_userinfo() -> &'static Regex {
    static USERINFO: OnceLock<Regex> = OnceLock::new();
    USERINFO.get_or_init(|| compiled(URL_USERINFO_PATTERN))
}

fn bearer() -> &'static Regex {
    static BEARER: OnceLock<Regex> = OnceLock::new();
    BEARER.get_or_init(|| compiled(BEARER_PATTERN))
}

fn labelled() -> &'static Regex {
    static LABELLED: OnceLock<Regex> = OnceLock::new();
    LABELLED.get_or_init(|| {
        compiled(&format!(
            r#"(?i)((?:{SECRET_LABELS})\\?["']?)(?:(\s*[:=]\s*)|(\s+))(?:(?:bearer|basic|digest|token|jwt|apikey|negotiate|dpop)\s+)?({SECRET_VALUE})"#
        ))
    })
}

fn token_label() -> &'static Regex {
    static TOKEN: OnceLock<Regex> = OnceLock::new();
    TOKEN.get_or_init(|| {
        compiled(&format!(
            r#"(?i)((?:token|bearer)\\?["']?)(\s*[:=]\s*)(?:(?:bearer|basic|token)\s+)?({SECRET_VALUE})"#
        ))
    })
}

fn nested() -> &'static Regex {
    static NESTED: OnceLock<Regex> = OnceLock::new();
    NESTED.get_or_init(|| {
        compiled(&format!(
            r#"(?i)((?:{SECRET_LABELS}|token|bearer)\\?["']?\s*[:=]\s*)[\[{{]"#
        ))
    })
}

fn home_path() -> &'static Regex {
    static HOME: OnceLock<Regex> = OnceLock::new();
    HOME.get_or_init(|| compiled(HOME_PATH_PATTERN))
}

fn string_end(bytes: &[u8], from: usize, quote: Option<u8>) -> usize {
    let mut i = from;
    while i < bytes.len() {
        let c = bytes[i];
        let next = bytes.get(i + 1).copied();
        if c != b'\\' {
            i += 1;
            if Some(c) == quote {
                return i;
            }
            continue;
        }
        if quote.is_none() && next == Some(b'"') {
            return i + 2;
        }
        i += 2;
        if quote.is_none() && next == Some(b'\\') {
            i += usize::from(bytes.get(i) == Some(&b'\\')) + 1;
        }
    }
    bytes.len()
}

fn subtree_end(bytes: &[u8], open: usize) -> usize {
    let mut depth = 0usize;
    let mut i = open;
    while i < bytes.len() {
        let c = bytes[i];
        if c == b'\\' && bytes.get(i + 1) == Some(&b'"') {
            i = string_end(bytes, i + 2, None);
            continue;
        }
        if c == b'"' || c == b'\'' {
            i = string_end(bytes, i + 1, Some(c));
            continue;
        }
        i += 1;
        if c == b'[' || c == b'{' {
            depth += 1;
        }
        if c == b']' || c == b'}' {
            depth = depth.saturating_sub(1);
            if depth == 0 {
                return i;
            }
        }
    }
    bytes.len()
}

fn mask_subtrees(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut at = 0;
    for caps in nested().captures_iter(text) {
        let label = caps.get(1).expect("label group");
        if label.start() < at {
            continue;
        }
        out.push_str(&text[at..label.end()]);
        out.push_str(MASK);
        at = subtree_end(text.as_bytes(), label.end());
    }
    out.push_str(&text[at..]);
    out
}

pub(crate) fn holds_known_token(text: &str) -> bool {
    opaque().iter().any(|pattern| pattern.is_match(text))
}

pub(crate) fn redact_output(raw: &str) -> String {
    let redacted = redact_text(raw);
    home_path().replace_all(&redacted, HOME_MASK).into_owned()
}

pub(crate) fn redact_text(raw: &str) -> String {
    let without_userinfo = url_userinfo().replace_all(raw, "${1}***@");
    let without_keys = private_key().replace_all(&without_userinfo, MASK);
    let without_opaque = opaque().iter().fold(without_keys.into_owned(), |text, re| {
        re.replace_all(&text, MASK).into_owned()
    });
    let without_bearer = bearer().replace_all(&without_opaque, "${1}${2}***");
    let without_labelled = labelled().replace_all(&without_bearer, |caps: &regex::Captures| {
        let label = &caps[1];
        if let Some(separator) = caps.get(2) {
            return format!("{label}{}{MASK}", separator.as_str());
        }
        if caps[4].len() < MIN_LOOSE_VALUE {
            return caps[0].to_string();
        }
        format!("{label}{}{MASK}", &caps[3])
    });
    let without_token = token_label().replace_all(&without_labelled, "${1}${2}***");
    mask_subtrees(&without_token)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::Deserialize;

    #[derive(Deserialize)]
    struct Corpus {
        mark: String,
        cases: Vec<Case>,
    }

    #[derive(Deserialize)]
    struct Case {
        name: String,
        input: String,
        leaks: Vec<String>,
        keeps: Vec<String>,
    }

    const CORPUS: &str = include_str!("redact_corpus.json");

    fn corpus() -> Corpus {
        let written: Corpus = serde_json::from_str(CORPUS).expect("shared corpus parses");
        serde_json::from_str(&CORPUS.replace(&written.mark, "")).expect("joined corpus parses")
    }

    #[test]
    fn the_corpus_file_holds_no_whole_key() {
        for pattern in opaque().iter().chain([private_key()]) {
            assert!(!pattern.is_match(CORPUS), "{pattern} matches the file");
        }
    }

    #[test]
    fn corpus_leaves_no_leak_and_keeps_every_keep() {
        let corpus = corpus();
        assert!(corpus.cases.len() > 20);
        for case in corpus.cases {
            let out = redact_text(&case.input);
            for leak in &case.leaks {
                assert!(
                    !out.contains(leak.as_str()),
                    "{}: leaked {leak} in {out}",
                    case.name
                );
            }
            for keep in &case.keeps {
                assert!(
                    out.contains(keep.as_str()),
                    "{}: lost {keep} in {out}",
                    case.name
                );
            }
        }
    }

    #[test]
    fn output_redaction_masks_credentials_and_home_paths() {
        let raw = concat!("remote: https://u:ghp_", "abcdefghijklmnopqrstuvwx@github.com/acme/ledger-core.git\nsh: /Users/mara/code/harborline/ledger-core/.husky/pre-push: failed\n/home/ci/work/payments-api");
        let out = redact_output(raw);

        assert!(!out.contains("abcdefghijklmnopqrstuvwx"));
        assert!(!out.contains("/Users/mara"));
        assert!(!out.contains("/home/ci"));
        assert!(out.contains("~/code/harborline/ledger-core/.husky/pre-push: failed"));
        assert!(out.contains("~/work/payments-api"));
        assert_eq!(redact_output(&out), out);
    }

    #[test]
    fn redaction_is_idempotent() {
        let once = redact_text("Authorization: Bearer abcdefghijklmnop https://u:p@host/x");
        assert_eq!(redact_text(&once), once);
    }

    #[test]
    fn handles_a_long_input_without_blowing_up() {
        let input = "A=b token budget ".repeat(20_000);
        assert_eq!(redact_text(&input), input);
    }
}
