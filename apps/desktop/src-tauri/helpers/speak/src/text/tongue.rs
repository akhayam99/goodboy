#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Tongue {
    English,
    Italian,
    Spanish,
    French,
    German,
}

impl Tongue {
    pub fn of(language: &str) -> Self {
        let code = language
            .split(['-', '_'])
            .next()
            .unwrap_or_default()
            .to_ascii_lowercase();
        match code.as_str() {
            "it" => Tongue::Italian,
            "es" => Tongue::Spanish,
            "fr" => Tongue::French,
            "de" => Tongue::German,
            _ => Tongue::English,
        }
    }
}
