use super::*;
use crate::mail::imap::bodystructure::{formatted_leaf, text_leaf};

fn leaves_of(raw: &str) -> Vec<Leaf> {
    parts_of(raw.as_bytes())
        .1
        .into_iter()
        .map(|part| part.leaf)
        .collect()
}

#[test]
fn a_nested_mail_gives_its_text_its_html_and_its_files() {
    let raw = "Subject: Report\r\nContent-Type: multipart/mixed; boundary=\"out;er\"\r\n\r\npreamble\r\n--out;er\r\nContent-Type: multipart/alternative; boundary=in\r\n\r\n--in\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nHello\r\n--in\r\nContent-Type: text/html\r\n\r\n<p>Hello</p>\r\n--in--\r\n\r\n--out;er\r\nContent-Type: application/pdf; name=\"a.pdf\"\r\nContent-Disposition: attachment; filename=\"invoice \\\"7\\\".pdf\"\r\nContent-Transfer-Encoding: base64\r\n\r\nQUJD\r\n--out;er--\r\nafter";
    let (head, parts) = parts_of(raw.as_bytes());
    assert!(head.starts_with(b"Subject: Report"));
    let sections: Vec<&str> = parts
        .iter()
        .map(|part| part.leaf.section.as_str())
        .collect();
    assert_eq!(sections, ["1.1", "1.2", "2"]);
    assert_eq!(parts[0].bytes, b"Hello");
    assert_eq!(parts[2].bytes, b"QUJD");
    assert!(parts[2].leaf.is_attached);
    assert_eq!(
        parts[2].leaf.filename().as_deref(),
        Some("invoice \"7\".pdf")
    );
    let leaves = leaves_of(raw);
    assert_eq!(
        text_leaf(&leaves).map(|leaf| leaf.section.as_str()),
        Some("1.1")
    );
    assert_eq!(
        formatted_leaf(&leaves).map(|leaf| leaf.section.as_str()),
        Some("1.2")
    );
    assert!(formatted_leaf(&leaves_of(&raw.replace("alternative", "mixed"))).is_none());
}

#[test]
fn a_plain_mail_is_one_part_and_wide_letters_are_read_as_they_came() {
    let raw = "Subject: x\nContent-Type: text/plain; charset=iso-8859-1\n\nCosì è\n";
    let parts = parts_of(raw.as_bytes()).1;
    assert_eq!(parts.len(), 1);
    assert_eq!(parts[0].leaf.section, "1");
    assert_eq!(parts[0].leaf.param("charset").as_deref(), Some("utf-8"));
    let encoded = "Content-Type: text/plain; charset=iso-8859-1\nContent-Transfer-Encoding: quoted-printable\n\nCos=EC\n";
    assert_eq!(
        leaves_of(encoded)[0].param("charset").as_deref(),
        Some("iso-8859-1")
    );
}

#[test]
fn a_broken_or_hostile_shape_ends_and_keeps_what_it_has() {
    assert_eq!(parts_of(b"").1.len(), 1);
    let open = "Content-Type: multipart/mixed; boundary=x\n\n--x\n\nfirst\n--x\n\nlast";
    assert_eq!(leaves_of(open).len(), 2);
    let missing = "Content-Type: multipart/mixed\n\nbody";
    assert_eq!(leaves_of(missing).len(), 1);
    let flood = format!(
        "Content-Type: multipart/mixed; boundary=x\n\n{}--x--\n",
        "--x\n\na\n".repeat(5_000)
    );
    assert_eq!(leaves_of(&flood).len(), 100);
    let mut deep = "tail".to_string();
    for level in 0..60 {
        deep = format!(
            "Content-Type: multipart/mixed; boundary=b{level}\n\n--b{level}\n{deep}\n--b{level}--\n"
        );
    }
    assert!(leaves_of(&deep).len() <= 1);
}
