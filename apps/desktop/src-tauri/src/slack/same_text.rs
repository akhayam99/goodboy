const URL_SCHEMES: [&str; 4] = ["https://", "http://", "mailto:", "tel:"];

fn bare_url(url: &str) -> &str {
    let without_scheme = URL_SCHEMES
        .iter()
        .find_map(|scheme| url.strip_prefix(scheme))
        .unwrap_or(url);
    without_scheme.trim_end_matches('/')
}

fn is_reference(target: &str) -> bool {
    target.starts_with(['@', '#', '!'])
}

fn is_link(target: &str) -> bool {
    URL_SCHEMES.iter().any(|scheme| target.starts_with(scheme))
}

fn plain_entity(inner: &str) -> Option<String> {
    let (target, label) = match inner.split_once('|') {
        Some((target, label)) => (target, Some(label)),
        None => (inner, None),
    };
    if is_reference(target) {
        return Some(target.to_string());
    }
    if !is_link(target) {
        return None;
    }
    match label.filter(|label| !label.is_empty() && bare_url(label) != bare_url(target)) {
        Some(label) => Some(format!("{target} {label}")),
        None => Some(target.to_string()),
    }
}

fn without_brackets(text: &str) -> String {
    let mut plain = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(open) = rest.find('<') {
        let (before, from_open) = rest.split_at(open);
        plain.push_str(before);
        let inside = &from_open[1..];
        let entity = inside
            .find(['>', '<', '\n'])
            .filter(|close| inside[*close..].starts_with('>'))
            .and_then(|close| Some((close, plain_entity(&inside[..close])?)));
        match entity {
            Some((close, words)) => {
                plain.push_str(&words);
                rest = &inside[close + 1..];
            }
            None => {
                plain.push('<');
                rest = inside;
            }
        }
    }
    plain.push_str(rest);
    plain
}

fn is_emoji_name(name: &str) -> bool {
    !name.is_empty()
        && name.chars().all(|c| {
            c.is_ascii_lowercase() || c.is_ascii_digit() || matches!(c, '_' | '-' | '+' | '\'')
        })
}

fn without_emoji_names(text: &str) -> String {
    let mut plain = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(open) = rest.find(':') {
        let (before, from_open) = rest.split_at(open);
        plain.push_str(before);
        let inside = &from_open[1..];
        match inside
            .find(':')
            .filter(|close| is_emoji_name(&inside[..*close]))
        {
            Some(close) => rest = &inside[close + 1..],
            None => {
                plain.push(':');
                rest = inside;
            }
        }
    }
    plain.push_str(rest);
    plain
}

fn is_symbol(c: char) -> bool {
    !c.is_ascii() && !c.is_alphanumeric() && !c.is_whitespace()
}

fn without_schemes(text: &str) -> String {
    URL_SCHEMES
        .iter()
        .fold(text.to_string(), |plain, scheme| plain.replace(scheme, ""))
}

fn normal_form(text: &str) -> String {
    let unescaped = without_brackets(text)
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&amp;", "&");
    let words: String = without_emoji_names(&without_schemes(&unescaped))
        .chars()
        .filter(|c| !is_symbol(*c))
        .collect();
    words.split_whitespace().collect::<Vec<_>>().join(" ")
}

pub(super) fn is_same_text(left: &str, right: &str) -> bool {
    let left = normal_form(left);
    !left.is_empty() && left == normal_form(right)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_slack_rewrites_still_reads_as_the_same_text() {
        for (sent, stored) in [
            ("a & b < c > d", "a &amp; b &lt; c &gt; d"),
            ("literal &amp; stays", "literal &amp; stays"),
            (
                "See https://acme.test/a?x=1&y=2",
                "See <https://acme.test/a?x=1&amp;y=2>",
            ),
            ("See acme.test now", "See <http://acme.test|acme.test> now"),
            (
                "Write robin@acme.test",
                "Write <mailto:robin@acme.test|robin@acme.test>",
            ),
            (
                "Read <https://acme.test/run|the run>",
                "Read <https://acme.test/run|the run>",
            ),
            ("<@U1> it is in", "<@U1|robin> it is in"),
            ("ask <#C1>", "ask <#C1|ledger-dev>"),
            ("two  spaces\n\nand lines ", "two spaces\nand lines"),
            ("Done 👍🏽 thanks", "Done :+1::skin-tone-3: thanks"),
            ("the cron’s fixed", "the cron’s fixed"),
        ] {
            assert!(is_same_text(sent, stored), "{sent} against {stored}");
        }
    }

    #[test]
    fn other_words_are_never_the_same_text() {
        for (sent, stored) in [
            ("Shipping today", "Shipping tomorrow"),
            (
                "Read <https://acme.test/1|the run>",
                "Read <https://acme.test/2|the run>",
            ),
            ("<@U1> it is in", "<@U2> it is in"),
            ("a < b", "a > b"),
            ("", ""),
            ("👍", ":eyes:"),
        ] {
            assert!(!is_same_text(sent, stored), "{sent} against {stored}");
        }
    }

    #[test]
    fn unclosed_brackets_and_colons_keep_their_words() {
        assert!(is_same_text("if a <b and c: d", "if a &lt;b and c: d"));
        assert!(!is_same_text("at 10:30", "at 10:45"));
    }
}
