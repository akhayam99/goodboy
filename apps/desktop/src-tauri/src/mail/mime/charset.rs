const WINDOWS_1252_HIGH: [char; 32] = [
    '\u{20ac}', '\u{81}', '\u{201a}', '\u{192}', '\u{201e}', '\u{2026}', '\u{2020}', '\u{2021}',
    '\u{2c6}', '\u{2030}', '\u{160}', '\u{2039}', '\u{152}', '\u{8d}', '\u{17d}', '\u{8f}',
    '\u{90}', '\u{2018}', '\u{2019}', '\u{201c}', '\u{201d}', '\u{2022}', '\u{2013}', '\u{2014}',
    '\u{2dc}', '\u{2122}', '\u{161}', '\u{203a}', '\u{153}', '\u{9d}', '\u{17e}', '\u{178}',
];

fn windows_1252(byte: u8) -> char {
    match byte {
        0x80..=0x9f => WINDOWS_1252_HIGH[usize::from(byte - 0x80)],
        other => char::from(other),
    }
}

fn latin_9(byte: u8) -> char {
    match byte {
        0xa4 => '\u{20ac}',
        0xa6 => '\u{160}',
        0xa8 => '\u{161}',
        0xb4 => '\u{17d}',
        0xb8 => '\u{17e}',
        0xbc => '\u{152}',
        0xbd => '\u{153}',
        0xbe => '\u{178}',
        other => char::from(other),
    }
}

pub(crate) fn decode_charset(bytes: &[u8], label: &str) -> String {
    let label = label.trim().to_ascii_lowercase();
    match label.as_str() {
        "iso-8859-1" | "latin1" | "windows-1252" | "cp1252" => {
            bytes.iter().map(|byte| windows_1252(*byte)).collect()
        }
        "iso-8859-15" | "latin9" => bytes.iter().map(|byte| latin_9(*byte)).collect(),
        _ => String::from_utf8_lossy(bytes).into_owned(),
    }
}

pub(crate) fn decode_unlabelled(bytes: &[u8]) -> String {
    match std::str::from_utf8(bytes) {
        Ok(text) => text.to_string(),
        Err(_) => decode_charset(bytes, "windows-1252"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_known_charset_reads_its_own_high_bytes() {
        for (bytes, label, expected) in [
            (&b"Perch\xc3\xa9"[..], "UTF-8", "Perch\u{e9}"),
            (b"plain", "us-ascii", "plain"),
            (b"Perch\xe9", "ISO-8859-1", "Perch\u{e9}"),
            (b"10 \xa4", "iso-8859-15", "10 \u{20ac}"),
            (
                b"\x93ciao\x94 \x80",
                "windows-1252",
                "\u{201c}ciao\u{201d} \u{20ac}",
            ),
            (b"a\xff", "shift_jis", "a\u{fffd}"),
        ] {
            assert_eq!(decode_charset(bytes, label), expected, "{label}");
        }
    }

    #[test]
    fn a_header_with_raw_eight_bit_bytes_falls_back_to_windows_1252() {
        assert_eq!(decode_unlabelled(b"citt\xe0"), "citt\u{e0}");
        assert_eq!(decode_unlabelled("citt\u{e0}".as_bytes()), "citt\u{e0}");
    }
}
