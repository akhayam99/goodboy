use std::hash::{DefaultHasher, Hash, Hasher};

const CLOSE: u8 = 12;
const FAINT: f32 = 0.05;
const NAMES: [(&str, [u8; 3]); 8] = [
    ("white", [255, 255, 255]),
    ("black", [0, 0, 0]),
    ("red", [255, 0, 0]),
    ("blue", [0, 0, 255]),
    ("green", [0, 128, 0]),
    ("gray", [128, 128, 128]),
    ("grey", [128, 128, 128]),
    ("whitesmoke", [245, 245, 245]),
];
const NOT_SHADES: [&str; 20] = [
    "none",
    "repeat",
    "no-repeat",
    "repeat-x",
    "repeat-y",
    "scroll",
    "fixed",
    "local",
    "center",
    "top",
    "left",
    "right",
    "bottom",
    "cover",
    "contain",
    "inherit",
    "initial",
    "unset",
    "revert",
    "currentcolor",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) enum Shade {
    Unknown,
    Clear,
    Rgb([u8; 3]),
    Word(u64),
}

fn hex_shade(digits: &str) -> Option<Shade> {
    if !digits.is_ascii() {
        return None;
    }
    let wide: String = match digits.len() {
        3 | 4 => digits.chars().flat_map(|digit| [digit, digit]).collect(),
        6 | 8 => digits.to_string(),
        _ => return None,
    };
    let part = |at: usize| u8::from_str_radix(wide.get(at..at + 2)?, 16).ok();
    let shade = [part(0)?, part(2)?, part(4)?];
    match part(6) {
        Some(alpha) if f32::from(alpha) / 255.0 < FAINT => Some(Shade::Clear),
        Some(alpha) if alpha < u8::MAX => Some(Shade::Unknown),
        _ => Some(Shade::Rgb(shade)),
    }
}

fn rgb_shade(value: &str) -> Option<Shade> {
    let inside = value
        .strip_prefix("rgba(")
        .or_else(|| value.strip_prefix("rgb("))?
        .strip_suffix(')')?;
    let parts: Vec<f32> = inside
        .split([',', '/', ' '])
        .filter(|part| !part.is_empty())
        .map_while(|part| part.parse().ok())
        .collect();
    let [red, green, blue, rest @ ..] = parts.as_slice() else {
        return None;
    };
    match rest.first() {
        Some(alpha) if *alpha < FAINT => Some(Shade::Clear),
        Some(alpha) if *alpha < 1.0 => Some(Shade::Unknown),
        _ => Some(Shade::Rgb(
            [*red, *green, *blue].map(|part| part.clamp(0.0, 255.0) as u8),
        )),
    }
}

fn word_shade(value: &str) -> Shade {
    let mut hasher = DefaultHasher::new();
    value.hash(&mut hasher);
    Shade::Word(hasher.finish())
}

pub(super) fn is_picture(value: &str) -> bool {
    value.contains("url(") || value.contains("gradient")
}

impl Shade {
    pub(super) fn of(value: &str) -> Option<Self> {
        if value.is_empty() || NOT_SHADES.contains(&value) {
            return None;
        }
        if value == "transparent" {
            return Some(Self::Clear);
        }
        if let Some(digits) = value.strip_prefix('#') {
            return hex_shade(digits);
        }
        if let Some((_, shade)) = NAMES.iter().find(|(name, _)| *name == value) {
            return Some(Self::Rgb(*shade));
        }
        if value.starts_with("rgb") {
            return rgb_shade(value).or(Some(Self::Unknown));
        }
        let is_word = value.starts_with(|first: char| first.is_ascii_alphabetic());
        is_word.then(|| word_shade(value))
    }

    pub(super) fn of_ground(value: &str) -> Option<Self> {
        if is_picture(value) {
            return Some(Self::Unknown);
        }
        value
            .split(' ')
            .find_map(Self::of)
            .filter(|shade| *shade != Self::Clear)
    }

    pub(super) fn is_lost_on(&self, ground: &Self) -> bool {
        match (self, ground) {
            (Self::Clear, _) => true,
            (Self::Rgb(ink), Self::Rgb(ground)) => ink
                .iter()
                .zip(ground)
                .all(|(ink, ground)| ink.abs_diff(*ground) <= CLOSE),
            (Self::Word(ink), Self::Word(ground)) => ink == ground,
            _ => false,
        }
    }
}
