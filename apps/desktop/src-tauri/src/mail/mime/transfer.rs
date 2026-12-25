fn six_bits(byte: u8) -> Option<u32> {
    match byte {
        b'A'..=b'Z' => Some(u32::from(byte - b'A')),
        b'a'..=b'z' => Some(u32::from(byte - b'a') + 26),
        b'0'..=b'9' => Some(u32::from(byte - b'0') + 52),
        b'+' => Some(62),
        b'/' => Some(63),
        _ => None,
    }
}

pub(crate) fn decode_base64(bytes: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(bytes.len() / 4 * 3);
    let mut held = 0u32;
    let mut bits = 0u32;
    for byte in bytes {
        if *byte == b'=' {
            held = 0;
            bits = 0;
            continue;
        }
        let Some(value) = six_bits(*byte) else {
            continue;
        };
        held = (held << 6) | value;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((held >> bits) as u8);
            held &= (1 << bits) - 1;
        }
    }
    out
}

fn hex_value(byte: u8) -> Option<u8> {
    char::from(byte).to_digit(16).map(|digit| digit as u8)
}

fn escaped_byte(rest: &[u8]) -> Option<u8> {
    let high = hex_value(*rest.first()?)?;
    let low = hex_value(*rest.get(1)?)?;
    Some(high * 16 + low)
}

pub(crate) fn decode_quoted_printable(bytes: &[u8]) -> Vec<u8> {
    let mut out = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while let Some(&byte) = bytes.get(index) {
        index += 1;
        if byte != b'=' {
            out.push(byte);
            continue;
        }
        let rest = &bytes[index..];
        if let Some(decoded) = escaped_byte(rest) {
            out.push(decoded);
            index += 2;
            continue;
        }
        let padding = rest
            .iter()
            .take(128)
            .take_while(|next| matches!(next, b' ' | b'\t' | b'\r'))
            .count();
        match rest.get(padding) {
            Some(b'\n') => {
                index += padding + 1;
                continue;
            }
            None => {
                index += padding;
                continue;
            }
            Some(_) => {}
        }
        out.push(b'=');
    }
    out
}

pub(crate) fn decode_transfer(bytes: &[u8], encoding: &str) -> Vec<u8> {
    match encoding.to_ascii_lowercase().as_str() {
        "base64" => decode_base64(bytes),
        "quoted-printable" => decode_quoted_printable(bytes),
        _ => bytes.to_vec(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base64_survives_line_breaks_padding_blocks_and_a_cut_tail() {
        assert_eq!(decode_base64(b"QWNt\r\nZSBv\r\ncHM="), b"Acme ops");
        assert_eq!(decode_base64(b"QQ==Qg=="), b"AB");
        assert_eq!(decode_base64(b"QWNtZSBvc"), b"Acme o");
        assert_eq!(decode_base64(b"!!!"), b"");
    }

    #[test]
    fn quoted_printable_joins_soft_breaks_and_keeps_a_stray_equals() {
        for (raw, expected) in [
            (&b"Perch=C3=A9 no"[..], "Perch\u{e9} no"),
            (b"long =\r\nline", "long line"),
            (b"long =  \r\nline", "long line"),
            (b"a = b", "a = b"),
            (b"cut =C", "cut =C"),
            (b"cut =", "cut "),
        ] {
            assert_eq!(
                String::from_utf8_lossy(&decode_quoted_printable(raw)),
                expected
            );
        }
    }

    #[test]
    fn a_long_run_after_an_equals_sign_is_read_once() {
        let hostile = format!("={}x", " ".repeat(200_000)).repeat(3);
        assert_eq!(
            decode_quoted_printable(hostile.as_bytes()).len(),
            hostile.len()
        );
    }
}
