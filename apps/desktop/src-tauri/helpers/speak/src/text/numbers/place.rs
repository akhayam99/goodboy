const OPENERS: [char; 14] = [
    '(', '[', '{', '"', '\'', '\u{201c}', '\u{201e}', '\u{2018}', '\u{ab}', '\u{bf}', '\u{a1}',
    '*', '~', '\u{2248}',
];
const CLOSERS: [char; 15] = [
    '.', ',', ';', ':', '!', '?', ')', ']', '}', '"', '\'', '\u{201d}', '\u{2019}', '\u{bb}',
    '\u{2026}',
];
const APOSTROPHES: [char; 2] = ['\'', '\u{2019}'];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Piece {
    pub lead: String,
    pub core: String,
    pub trail: String,
    pub lower: String,
}

fn elided(text: &str) -> usize {
    let Some((at, mark)) = text
        .char_indices()
        .find(|(_, letter)| !letter.is_alphabetic())
    else {
        return 0;
    };
    let after = at + mark.len_utf8();
    let is_elision = at > 0
        && APOSTROPHES.contains(&mark)
        && text[after..].starts_with(|letter: char| letter.is_ascii_digit());
    match is_elision {
        true => after,
        false => 0,
    }
}

impl Piece {
    pub fn of(raw: &str) -> Self {
        let opened = raw.trim_start_matches(OPENERS);
        let opened = &opened[elided(opened)..];
        let core = opened.trim_end_matches(CLOSERS);
        Self {
            lead: raw[..raw.len() - opened.len()].to_string(),
            core: core.to_string(),
            trail: opened[core.len()..].to_string(),
            lower: core.to_lowercase(),
        }
    }

    pub fn has_digit(&self) -> bool {
        self.core.contains(|letter: char| letter.is_ascii_digit())
    }
}

pub struct Place<'text> {
    pieces: &'text [Piece],
    at: usize,
}

impl<'text> Place<'text> {
    pub fn new(pieces: &'text [Piece], at: usize) -> Self {
        Self { pieces, at }
    }

    pub fn here(&self) -> &'text Piece {
        &self.pieces[self.at]
    }

    pub fn next(&self) -> Option<&'text Piece> {
        self.pieces.get(self.at + 1)
    }

    pub fn after(&self, steps: usize) -> Option<&'text Piece> {
        let last = self.at + steps;
        let is_joined = (self.at..last).all(|index| {
            self.pieces
                .get(index)
                .is_some_and(|piece| piece.trail.is_empty())
                && self
                    .pieces
                    .get(index + 1)
                    .is_some_and(|piece| piece.lead.is_empty())
        });
        match is_joined {
            true => self.pieces.get(last),
            false => None,
        }
    }

    pub fn after_word(&self, steps: usize) -> &'text str {
        self.after(steps).map_or("", |piece| piece.lower.as_str())
    }

    pub fn before(&self) -> Option<&'text Piece> {
        let piece = self.pieces.get(self.at.checked_sub(1)?)?;
        piece.trail.is_empty().then_some(piece)
    }

    pub fn before_word(&self) -> &'text str {
        self.before().map_or("", |piece| piece.lower.as_str())
    }

    pub fn is_any_before(&self, steps: usize, words: &[&str]) -> bool {
        self.pieces[self.at.saturating_sub(steps)..self.at]
            .iter()
            .any(|piece| words.contains(&piece.lower.as_str()))
    }

    pub fn word_before(&self, steps: usize) -> &'text str {
        self.at
            .checked_sub(steps)
            .and_then(|index| self.pieces.get(index))
            .map_or("", |piece| piece.lower.as_str())
    }

    pub fn is_after_a_name(&self) -> bool {
        self.before()
            .is_some_and(|piece| piece.core.starts_with(char::is_uppercase))
    }
}
