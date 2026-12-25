use super::grammar::{Grammar, MAX_WHOLE};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Numeral {
    pub whole: u64,
    pub decimals: String,
    pub mark: char,
}

fn is_digits(text: &str) -> bool {
    !text.is_empty() && text.bytes().all(|letter| letter.is_ascii_digit())
}

fn whole_of(digits: &str) -> Option<u64> {
    if !is_digits(digits) || (digits.len() > 1 && digits.starts_with('0')) {
        return None;
    }
    digits.parse().ok().filter(|whole| *whole <= MAX_WHOLE)
}

fn grouped(text: &str, mark: char) -> Option<u64> {
    let mut groups = text.split(mark);
    let first = groups.next()?;
    let is_grouped = is_digits(first) && first.len() <= 3 && !first.starts_with('0');
    let is_valid = is_grouped && groups.all(|group| group.len() == 3 && is_digits(group));
    match is_valid {
        true => whole_of(&text.replace(mark, "")),
        false => None,
    }
}

impl Numeral {
    fn integer(whole: u64) -> Self {
        Self {
            whole,
            decimals: String::new(),
            mark: ' ',
        }
    }

    pub fn read<G: Grammar + ?Sized>(text: &str, grammar: &G) -> Option<Self> {
        let Some(last) = text.rfind(['.', ',']) else {
            return whole_of(text).map(Self::integer);
        };
        let (head, tail) = (&text[..last], &text[last + 1..]);
        let mark = text[last..].chars().next()?;
        if !is_digits(tail) {
            return None;
        }
        let thousands = grammar.thousands_mark();
        if is_digits(head) {
            let is_thousands = mark == thousands && tail.len() == 3;
            if let Some(whole) = grouped(text, mark).filter(|_| is_thousands) {
                return Some(Self::integer(whole));
            }
            return Some(Self {
                whole: whole_of(head)?,
                decimals: tail.to_string(),
                mark,
            });
        }
        if head.contains(mark) {
            let is_thousands = mark == thousands || mark == ',';
            return grouped(text, mark)
                .filter(|_| is_thousands)
                .map(Self::integer);
        }
        let other = match mark {
            ',' => '.',
            _ => ',',
        };
        Some(Self {
            whole: grouped(head, other)?,
            decimals: tail.to_string(),
            mark,
        })
    }

    pub fn has_decimals(&self) -> bool {
        !self.decimals.is_empty()
    }

    pub fn times(&self, scale: u64, zeros: usize) -> Option<Self> {
        if self.decimals.len() > zeros {
            return None;
        }
        let part = format!("{:0<zeros$}", self.decimals).parse::<u64>().ok()?;
        let whole = self.whole.checked_mul(scale)?.checked_add(part)?;
        (whole <= MAX_WHOLE).then(|| Self::integer(whole))
    }
}
