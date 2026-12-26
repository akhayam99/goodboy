const MAX_ENTITY_BYTES: usize = 10;

fn named(name: &str) -> Option<char> {
    let found = match name {
        "amp" => '&',
        "lt" => '<',
        "gt" => '>',
        "quot" => '"',
        "apos" => '\'',
        "nbsp" => ' ',
        "copy" => '\u{a9}',
        "reg" => '\u{ae}',
        "trade" => '\u{2122}',
        "euro" => '\u{20ac}',
        "pound" => '\u{a3}',
        "hellip" => '\u{2026}',
        "mdash" => '\u{2014}',
        "ndash" => '\u{2013}',
        "lsquo" => '\u{2018}',
        "rsquo" => '\u{2019}',
        "ldquo" => '\u{201c}',
        "rdquo" => '\u{201d}',
        "laquo" => '\u{ab}',
        "raquo" => '\u{bb}',
        "middot" => '\u{b7}',
        "bull" => '\u{2022}',
        "deg" => '\u{b0}',
        "times" => '\u{d7}',
        "agrave" => '\u{e0}',
        "aacute" => '\u{e1}',
        "egrave" => '\u{e8}',
        "eacute" => '\u{e9}',
        "igrave" => '\u{ec}',
        "iacute" => '\u{ed}',
        "ograve" => '\u{f2}',
        "oacute" => '\u{f3}',
        "ugrave" => '\u{f9}',
        "uacute" => '\u{fa}',
        "Agrave" => '\u{c0}',
        "Egrave" => '\u{c8}',
        "Eacute" => '\u{c9}',
        "ccedil" => '\u{e7}',
        "ntilde" => '\u{f1}',
        "auml" => '\u{e4}',
        "ouml" => '\u{f6}',
        "uuml" => '\u{fc}',
        "shy" => '\u{ad}',
        "zwnj" => '\u{200c}',
        "zwj" => '\u{200d}',
        _ => return None,
    };
    Some(found)
}

fn numbered(name: &str) -> Option<char> {
    let digits = name.strip_prefix('#')?;
    let code = match digits
        .strip_prefix('x')
        .or_else(|| digits.strip_prefix('X'))
    {
        Some(hex) => u32::from_str_radix(hex, 16).ok()?,
        None => digits.parse().ok()?,
    };
    char::from_u32(code)
}

pub(super) fn entity_at(rest: &str) -> Option<(char, usize)> {
    let body = rest.strip_prefix('&')?;
    let end = body
        .bytes()
        .take(MAX_ENTITY_BYTES + 1)
        .position(|byte| byte == b';')?;
    let name = &body[..end];
    let character = numbered(name).or_else(|| named(name))?;
    Some((character, end + 2))
}
