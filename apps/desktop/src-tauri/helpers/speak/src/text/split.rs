use super::prepare::{prepare, Rules};

pub const MAX_TOKENS: usize = 50;
const SENTENCE_ENDINGS: &str = ".!...?";
const CLAUSE_ENDINGS: &str = ",;:";

pub trait Tokens {
    fn encode(&self, text: &str) -> Result<Vec<u32>, String>;
    fn decode(&self, tokens: &[u32]) -> Result<String, String>;
}

struct Segment {
    tokens: usize,
    text: String,
}

fn marks(tokens: &dyn Tokens, text: &str) -> Result<Vec<u32>, String> {
    Ok(tokens.encode(text)?.into_iter().skip(1).collect())
}

fn is_inside_a_number(tokens: &dyn Tokens, ids: &[u32], start: usize) -> Result<bool, String> {
    let before = tokens.decode(&ids[..start])?;
    let after = tokens.decode(&ids[start..])?;
    let mut tail = before.chars().rev();
    let is_period = tail.next() == Some('.');
    let is_after_digit = tail.next().is_some_and(|letter| letter.is_ascii_digit());
    let is_before_digit = after
        .chars()
        .next()
        .is_some_and(|letter| letter.is_ascii_digit());
    Ok(is_period && is_after_digit && is_before_digit)
}

fn boundaries(
    tokens: &dyn Tokens,
    ids: &[u32],
    marks: &[u32],
    should_keep_numbers: bool,
) -> Result<Vec<usize>, String> {
    let mut starts = vec![0];
    let mut was_mark = false;
    for (index, id) in ids.iter().enumerate() {
        if marks.contains(id) {
            was_mark = true;
            continue;
        }
        let is_start =
            was_mark && !(should_keep_numbers && is_inside_a_number(tokens, ids, index)?);
        if is_start {
            starts.push(index);
        }
        was_mark = false;
    }
    starts.push(ids.len());
    Ok(starts)
}

fn segments(tokens: &dyn Tokens, ids: &[u32], starts: &[usize]) -> Result<Vec<Segment>, String> {
    starts
        .windows(2)
        .map(|pair| {
            Ok(Segment {
                tokens: pair[1] - pair[0],
                text: tokens.decode(&ids[pair[0]..pair[1]])?,
            })
        })
        .collect()
}

pub fn split(tokens: &dyn Tokens, text: &str, rules: &Rules) -> Result<Vec<String>, String> {
    let Some(prepared) = prepare(text, rules) else {
        return Ok(Vec::new());
    };
    let ids = tokens.encode(prepared.text.trim())?;
    let sentence_marks = marks(tokens, SENTENCE_ENDINGS)?;
    let clause_marks = marks(tokens, CLAUSE_ENDINGS)?;
    let sentences = segments(
        tokens,
        &ids,
        &boundaries(tokens, &ids, &sentence_marks, true)?,
    )?;
    let mut refined = Vec::new();
    for sentence in sentences {
        if sentence.tokens <= MAX_TOKENS {
            refined.push(sentence);
            continue;
        }
        let ids = tokens.encode(sentence.text.trim())?;
        let clauses = segments(
            tokens,
            &ids,
            &boundaries(tokens, &ids, &clause_marks, false)?,
        )?;
        if clauses.len() > 1 {
            refined.extend(clauses);
            continue;
        }
        refined.push(sentence);
    }
    let mut chunks = Vec::new();
    let mut chunk = String::new();
    let mut held = 0;
    for segment in refined {
        if chunk.is_empty() {
            chunk = segment.text;
            held = segment.tokens;
            continue;
        }
        if held + segment.tokens > MAX_TOKENS {
            chunks.push(chunk.trim().to_string());
            chunk = segment.text;
            held = segment.tokens;
            continue;
        }
        chunk.push(' ');
        chunk.push_str(&segment.text);
        held += segment.tokens;
    }
    if !chunk.is_empty() {
        chunks.push(chunk.trim().to_string());
    }
    Ok(chunks)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fake::WordTokens;

    fn sentence(words: usize, ending: &str) -> String {
        let body = (0..words)
            .map(|index| format!("parola{index}"))
            .collect::<Vec<_>>()
            .join(" ");
        format!("{body}{ending}")
    }

    #[test]
    fn a_short_text_is_one_chunk() {
        let chunks = split(
            &WordTokens,
            "Fatto. Se cambi idea, puoi annullare.",
            &Rules::of("it"),
        )
        .expect("split");
        assert_eq!(chunks, vec!["Fatto. Se cambi idea, puoi annullare."]);
    }

    #[test]
    fn a_long_text_breaks_between_sentences() {
        let text = [sentence(30, "."), sentence(30, "?"), sentence(5, "!")].join(" ");
        let chunks = split(&WordTokens, &text, &Rules::of("it")).expect("split");
        assert_eq!(chunks.len(), 2);
        assert!(chunks[0].ends_with("parola29."));
        assert!(chunks[1].starts_with("parola0"));
        assert!(chunks[1].ends_with("parola4!"));
    }

    #[test]
    fn a_sentence_that_is_too_long_breaks_on_commas() {
        let text = format!("{} {}", sentence(40, ","), sentence(40, "."));
        let chunks = split(&WordTokens, &text, &Rules::of("it")).expect("split");
        assert_eq!(chunks.len(), 2);
        assert!(chunks[0].ends_with("parola39,"));
    }

    #[test]
    fn a_sentence_that_is_too_long_and_has_no_comma_stays_whole() {
        let chunks = split(&WordTokens, &sentence(80, "."), &Rules::of("it")).expect("split");
        assert_eq!(chunks.len(), 1);
    }

    #[test]
    fn a_decimal_number_is_not_a_sentence_end() {
        let text = format!("{} La versione 3.14 \u{e8} uscita.", sentence(48, "."));
        let chunks = split(&WordTokens, &text, &Rules::of("it")).expect("split");
        assert_eq!(chunks.len(), 2);
        assert_eq!(chunks[1], "La versione 3.14 \u{e8} uscita.");
    }

    #[test]
    fn an_empty_text_has_no_chunk() {
        assert!(split(&WordTokens, "   ", &Rules::of("it"))
            .expect("split")
            .is_empty());
    }
}
