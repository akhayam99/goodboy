const URL_SCHEMES: [&str; 4] = ["https://", "http://", "mailto:", "tel:"];

const EMOJI_NAMES: [(char, &str); 30] = [
    ('\u{1F44D}', "+1"),
    ('\u{1F44E}', "-1"),
    ('\u{1F440}', "eyes"),
    ('\u{2705}', "white_check_mark"),
    ('\u{2714}', "heavy_check_mark"),
    ('\u{274C}', "x"),
    ('\u{1F389}', "tada"),
    ('\u{1F64F}', "pray"),
    ('\u{1F680}', "rocket"),
    ('\u{1F525}', "fire"),
    ('\u{2764}', "heart"),
    ('\u{1F4AF}', "100"),
    ('\u{26A0}', "warning"),
    ('\u{2728}', "sparkles"),
    ('\u{1F41B}', "bug"),
    ('\u{1F44B}', "wave"),
    ('\u{1F44F}', "clap"),
    ('\u{1F64C}', "raised_hands"),
    ('\u{1F44C}', "ok_hand"),
    ('\u{1F4AA}', "muscle"),
    ('\u{1F642}', "slightly_smiling_face"),
    ('\u{1F604}', "smile"),
    ('\u{1F605}', "sweat_smile"),
    ('\u{1F602}', "joy"),
    ('\u{1F609}', "wink"),
    ('\u{1F914}', "thinking_face"),
    ('\u{1F6A8}', "rotating_light"),
    ('\u{1F4DD}', "memo"),
    ('\u{1F534}', "red_circle"),
    ('\u{1F7E2}', "large_green_circle"),
];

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

fn one_name(name: &str) -> &str {
    match name {
        "thumbsup" => "+1",
        "thumbsdown" => "-1",
        other => other,
    }
}

fn with_one_name(text: &str) -> String {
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
            Some(close) => {
                let name = &inside[..close];
                if !name.starts_with("skin-tone-") {
                    plain.push_str(&format!(":{}:", one_name(name)));
                }
                rest = &inside[close + 1..];
            }
            None => {
                plain.push(':');
                rest = inside;
            }
        }
    }
    plain.push_str(rest);
    plain
}

fn is_emoji_variant(c: char) -> bool {
    matches!(c, '\u{FE0F}' | '\u{1F3FB}'..='\u{1F3FF}')
}

fn with_emoji_names(text: &str) -> String {
    let mut named = String::with_capacity(text.len());
    for c in text.chars().filter(|c| !is_emoji_variant(*c)) {
        match EMOJI_NAMES.iter().find(|(emoji, _)| *emoji == c) {
            Some((_, name)) => named.push_str(&format!(":{name}:")),
            None => named.push(c),
        }
    }
    named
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
    with_emoji_names(&with_one_name(&without_schemes(&unescaped)))
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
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
            ("Done :thumbsup:", "Done :+1:"),
            (
                "Merged ✅ and live 🎉",
                "Merged :white_check_mark: and live :tada:",
            ),
            ("Careful ⚠️ here", "Careful :warning: here"),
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
            ("Approved 👍", "Approved :-1:"),
            ("Approved 👍", "Approved 👎"),
            ("Approved 👍", "Approved"),
            ("Approved 🦭", "Approved :+1:"),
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
