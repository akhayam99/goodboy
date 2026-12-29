const MOST_LAYERS: usize = 8;
const OPEN: &str = "<!";

fn plain_words(inside: &str) -> Option<&str> {
    let (target, label) = inside.split_once('|').unwrap_or((inside, ""));
    match target {
        "everyone" | "channel" | "here" => Some(target),
        _ if target.starts_with("subteam^") => Some(match label.trim_start_matches('@') {
            "" => "the group",
            name => name,
        }),
        _ => None,
    }
}

fn without_one_layer(text: &str) -> String {
    let mut plain = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(open) = rest.find(OPEN) {
        let (before, from_open) = rest.split_at(open);
        plain.push_str(before);
        let inside = &from_open[OPEN.len()..];
        let words = inside
            .find(['>', '<', '\n'])
            .filter(|close| inside[*close..].starts_with('>'))
            .and_then(|close| Some((close, plain_words(&inside[..close])?)));
        match words {
            Some((close, words)) => {
                plain.push_str(words);
                rest = &inside[close + 1..];
            }
            None => {
                plain.push_str(OPEN);
                rest = inside;
            }
        }
    }
    plain.push_str(rest);
    plain
}

pub(super) fn harmless_mentions(text: &str) -> String {
    let mut plain = text.to_string();
    for _ in 0..MOST_LAYERS {
        let next = without_one_layer(&plain);
        if next == plain {
            return plain;
        }
        plain = next;
    }
    plain.replace(OPEN, "&lt;!")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(serde::Deserialize)]
    struct Case {
        name: String,
        text: String,
        harmless: String,
    }

    #[test]
    fn a_mention_that_wakes_a_crowd_becomes_plain_words() {
        let cases: Vec<Case> = serde_json::from_str(include_str!(
            "../../../../../packages/core/src/harmless-mentions.fixture.json"
        ))
        .expect("the shared fixture parses");
        assert!(!cases.is_empty());
        for case in cases {
            assert_eq!(
                harmless_mentions(&case.text),
                case.harmless,
                "{}",
                case.name
            );
        }
    }

    #[test]
    fn a_mention_wrapped_many_times_never_comes_out_whole() {
        let wrapped = format!("{}everyone{}", "<!".repeat(4_000), ">".repeat(4_000));
        assert!(!harmless_mentions(&wrapped).contains("<!everyone>"));
        let labels = format!("{}<!here>{}", "<!subteam^S1|".repeat(50), ">".repeat(50));
        assert!(!harmless_mentions(&labels).contains("<!here>"));
    }
}
