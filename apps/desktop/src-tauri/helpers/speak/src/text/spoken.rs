use std::sync::LazyLock;

use regex::{Captures, Regex};

const SPELLINGS: [(&str, &str); 3] = [
    ("checkout", "cec\u{e0}ut"),
    ("pull request", "pul requ\u{e8}st"),
    ("payments-api", "p\u{e8}iments ei pi ai"),
];
const LINE_ENDINGS: [char; 7] = ['.', '!', '?', '\u{2026}', ',', ';', ':'];
const TRAILING_MARKS: [char; 7] = ['.', ',', ';', ':', '!', '?', ')'];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Forms {
    Italian,
    English,
    Plain,
}

impl Forms {
    fn of(language: &str) -> Self {
        let code = language
            .split(['-', '_'])
            .next()
            .unwrap_or_default()
            .to_ascii_lowercase();
        match code.as_str() {
            "it" => Forms::Italian,
            "en" => Forms::English,
            _ => Forms::Plain,
        }
    }

    fn dot(self) -> &'static str {
        match self {
            Forms::Italian => " punto ",
            Forms::English => " dot ",
            Forms::Plain => " ",
        }
    }

    fn number(self) -> &'static str {
        match self {
            Forms::Italian => "numero ",
            Forms::English => "number ",
            Forms::Plain => "",
        }
    }
}

fn pattern(source: &str) -> Regex {
    Regex::new(source).expect("a fixed pattern compiles")
}

static FENCE: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\s*(?:```|~~~)"));
static RULE: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\s*(?:-{3,}|\*{3,}|_{3,})\s*$"));
static QUOTE: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\s*(?:>\s?)+"));
static HEADING: LazyLock<Regex> = LazyLock::new(|| pattern(r"^\s{0,3}#{1,6}\s+"));
static ITEM: LazyLock<Regex> =
    LazyLock::new(|| pattern(r"^\s*(?:[-*+]|\d{1,3}[.)])\s+(?:\[[ xX]\]\s+)?"));
static LINK: LazyLock<Regex> = LazyLock::new(|| pattern(r"!?\[([^\]]*)\]\([^)\s]*\)"));
static POINTED: LazyLock<Regex> = LazyLock::new(|| pattern(r"<(https?://[^\s<>]+)>"));
static STRONG: LazyLock<Regex> = LazyLock::new(|| pattern(r"\*+|~~|`+|\|"));
static UNDERLINE_OPEN: LazyLock<Regex> = LazyLock::new(|| pattern(r"(^|[\s(])_+([^\s_])"));
static UNDERLINE_CLOSE: LazyLock<Regex> = LazyLock::new(|| pattern(r"([^\s_])_+([\s.,;:!?)]|$)"));
static ADDRESS: LazyLock<Regex> = LazyLock::new(|| pattern(r"(?:https?://|www\.)[^\s<>]+"));
static SLASHED: LazyLock<Regex> = LazyLock::new(|| {
    pattern(r"(?:~|\.{1,2})?/[\w@.+-]+(?:/[\w@.+-]+)*/?|[\w@.+-]+(?:/[\w@.+-]+)+/?")
});
static EXTENSION: LazyLock<Regex> = LazyLock::new(|| pattern(r"\.[A-Za-z0-9]{1,8}$"));
static NUMBERED: LazyLock<Regex> = LazyLock::new(|| pattern(r"(^|[^\w&#])#(\d+)\b"));
static DASHED: LazyLock<Regex> = LazyLock::new(|| pattern(r"[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)+"));
static SPELLED: LazyLock<Vec<(Regex, &'static str)>> = LazyLock::new(|| {
    SPELLINGS
        .iter()
        .map(|(written, spoken)| {
            let source = format!(r"(?i)\b{}\b", regex::escape(written));
            (pattern(&source), *spoken)
        })
        .collect()
});

fn without_marks(text: &str) -> String {
    let text = LINK.replace_all(text, "$1");
    let text = POINTED.replace_all(&text, "$1");
    let text = STRONG.replace_all(&text, "");
    let text = UNDERLINE_OPEN.replace_all(&text, "$1$2");
    UNDERLINE_CLOSE.replace_all(&text, "$1$2").into_owned()
}

fn without_blocks(text: &str) -> String {
    let mut lines = Vec::new();
    let mut is_code = false;
    for line in text.lines() {
        if FENCE.is_match(line) {
            is_code = !is_code;
            continue;
        }
        if is_code || RULE.is_match(line) {
            continue;
        }
        let line = QUOTE.replace(line, "");
        let heading = HEADING.replace(&line, "");
        let item = ITEM.replace(&heading, "");
        let is_own_sentence = heading.len() != line.len() || item.len() != heading.len();
        let line = without_marks(&item);
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        if !is_own_sentence {
            lines.push(line.to_string());
            continue;
        }
        let mut letters = line.chars();
        let first: String = letters
            .next()
            .into_iter()
            .flat_map(char::to_uppercase)
            .collect();
        let ending = match line.ends_with(LINE_ENDINGS) {
            true => "",
            false => ".",
        };
        lines.push(format!("{first}{}{ending}", letters.as_str()));
    }
    lines.join(" ")
}

fn with_its_tail(found: &str, speak: impl Fn(&str) -> String) -> String {
    let body = found.trim_end_matches(TRAILING_MARKS);
    format!("{}{}", speak(body), &found[body.len()..])
}

fn host_of(address: &str, forms: Forms) -> String {
    let rest = address
        .trim_start_matches("https://")
        .trim_start_matches("http://")
        .trim_start_matches("www.");
    let host = rest.split(['/', '?', '#', ':']).next().unwrap_or(rest);
    host.replace('.', forms.dot())
}

fn name_of(path: &str, forms: Forms) -> String {
    let is_rooted = ["/", "./", "../", "~/"]
        .iter()
        .any(|start| path.starts_with(start));
    let trimmed = path.trim_end_matches('/');
    let last = trimmed.rsplit('/').next().unwrap_or(trimmed);
    let has_letter = path.chars().any(char::is_alphabetic);
    if !has_letter {
        return path.to_string();
    }
    if !is_rooted && !EXTENSION.is_match(last) {
        return path.replace('/', " ");
    }
    last.trim_start_matches('.')
        .replace('.', forms.dot())
        .replace(['-', '_'], " ")
}

fn spelled(text: &str, forms: Forms) -> String {
    if forms != Forms::Italian {
        return text.to_string();
    }
    SPELLED
        .iter()
        .fold(text.to_string(), |text, (written, spoken)| {
            written.replace_all(&text, *spoken).into_owned()
        })
}

fn undashed(found: &Captures) -> String {
    let name = &found[0];
    match name.chars().any(char::is_alphabetic) {
        true => name.replace('-', " "),
        false => name.to_string(),
    }
}

pub fn spoken(text: &str, language: &str) -> String {
    let forms = Forms::of(language);
    let text = without_blocks(text);
    let text = ADDRESS.replace_all(&text, |found: &Captures| {
        with_its_tail(&found[0], |address| host_of(address, forms))
    });
    let text = SLASHED.replace_all(&text, |found: &Captures| {
        with_its_tail(&found[0], |path| name_of(path, forms))
    });
    let text = spelled(&text, forms);
    let text = NUMBERED.replace_all(&text, format!("${{1}}{}$2", forms.number()));
    let text = DASHED.replace_all(&text, undashed);
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn spoken(text: &str) -> String {
        super::spoken(text, "it")
    }

    #[test]
    fn english_says_dot_and_number_and_keeps_its_own_words() {
        assert_eq!(
            super::spoken("See www.acme.io for #12.", "en"),
            "See acme dot io for number 12."
        );
        assert_eq!(
            super::spoken("Open src/main.rs after the checkout.", "en-US"),
            "Open main dot rs after the checkout."
        );
    }

    #[test]
    fn another_language_gets_plain_forms() {
        assert_eq!(
            super::spoken("Voir www.acme.io et src/main.rs pour #12.", "fr"),
            "Voir acme io et main rs pour 12."
        );
        assert_eq!(
            super::spoken("Le checkout de notify-relay.", ""),
            "Le checkout de notify relay."
        );
    }

    #[test]
    fn the_language_is_read_from_its_first_part_in_any_case() {
        assert_eq!(Forms::of("it-IT"), Forms::Italian);
        assert_eq!(Forms::of("EN_gb"), Forms::English);
        assert_eq!(Forms::of("auto"), Forms::Plain);
    }

    #[test]
    fn the_tested_spellings_replace_whole_words_only() {
        assert_eq!(
            spoken("Quella del checkout aspetta te."),
            "Quella del cec\u{e0}ut aspetta te."
        );
        assert_eq!(
            spoken("La pull request di payments-api \u{e8} verde."),
            "La pul requ\u{e8}st di p\u{e8}iments ei pi ai \u{e8} verde."
        );
        assert_eq!(spoken("Checkout fatto."), "cec\u{e0}ut fatto.");
        assert_eq!(spoken("I checkouts restano."), "I checkouts restano.");
    }

    #[test]
    fn a_name_with_a_dash_is_read_as_words() {
        assert_eq!(
            spoken("Il deploy di notify-relay \u{e8} fallito."),
            "Il deploy di notify relay \u{e8} fallito."
        );
        assert_eq!(
            spoken("Dal 10-12 al 2026-12-22."),
            "Dal 10-12 al 2026-12-22."
        );
        assert_eq!(spoken("Aspetta - poi riparti."), "Aspetta - poi riparti.");
    }

    #[test]
    fn a_name_with_a_slash_is_read_as_words() {
        assert_eq!(
            spoken("Ho aperto acme/ledger-core."),
            "Ho aperto acme ledger core."
        );
        assert_eq!(spoken("Aperto 24/7 e/o chiuso."), "Aperto 24/7 e o chiuso.");
    }

    #[test]
    fn a_number_with_a_hash_is_read_as_a_number() {
        assert_eq!(
            spoken("Ho unito la #2918 e la #7."),
            "Ho unito la numero 2918 e la numero 7."
        );
        assert_eq!(spoken("#42 \u{e8} pronta"), "numero 42 \u{e8} pronta");
        assert_eq!(spoken("Il colore a#12 resta."), "Il colore a#12 resta.");
    }

    #[test]
    fn a_file_path_is_read_as_its_file_name() {
        assert_eq!(
            spoken("Ho cambiato apps/desktop/src/main.rs."),
            "Ho cambiato main punto rs."
        );
        assert_eq!(
            spoken("Guarda ./scripts/run-all.sh e ~/notes/"),
            "Guarda run all punto sh e notes"
        );
        assert_eq!(spoken("Sta in /usr/local/bin."), "Sta in bin.");
        assert_eq!(spoken("Leggi docs/.env.example"), "Leggi env punto example");
    }

    #[test]
    fn a_link_is_read_as_its_site() {
        assert_eq!(
            spoken("Vedi https://www.harborline.dev/docs/setup?tab=2."),
            "Vedi harborline punto dev."
        );
        assert_eq!(
            spoken("Apri <http://northwind.example:8080/a> ora"),
            "Apri northwind punto example ora"
        );
        assert_eq!(spoken("Su www.acme.io, credo."), "Su acme punto io, credo.");
    }

    #[test]
    fn a_markdown_link_keeps_its_words() {
        assert_eq!(
            spoken("Ho aperto [la review](https://acme.dev/pull/7) e ![lo schema](a.png)."),
            "Ho aperto la review e lo schema."
        );
        assert_eq!(
            spoken("Unita [#12](https://acme.dev/pull/12)."),
            "Unita numero 12."
        );
    }

    #[test]
    fn markdown_marks_are_removed() {
        assert_eq!(
            spoken("**Fatto**: ho usato `git rebase` e _basta_, ~~forse~~."),
            "Fatto: ho usato git rebase e basta, forse."
        );
        assert_eq!(
            spoken("La variabile is_ready resta."),
            "La variabile is_ready resta."
        );
    }

    #[test]
    fn headings_and_list_items_become_sentences() {
        let text =
            "## Cosa ho fatto\n\n- il rebase\n- [x] i test\n1. il push.\n\n> Nota: tutto verde";
        assert_eq!(
            spoken(text),
            "Cosa ho fatto. Il rebase. I test. Il push. Nota: tutto verde"
        );
    }

    #[test]
    fn code_blocks_and_rules_are_left_out() {
        let text = "Ecco:\n```ts\nconst a = 1;\n```\n---\nFine.";
        assert_eq!(spoken(text), "Ecco: Fine.");
    }

    #[test]
    fn plain_text_is_left_alone() {
        let text = "Domani alle nove e mezza hai la call con Harborline.";
        assert_eq!(spoken(text), text);
    }
}
