use super::*;
use crate::mail::imap::reader::Chunk;
use crate::mail::imap::value::parse_values;

fn read(text: &str) -> Vec<Leaf> {
    let values = parse_values(&[Chunk::Text(text.as_bytes().to_vec())]).unwrap();
    leaves(&values[0])
}

const PLAIN: &str =
    "(\"TEXT\" \"PLAIN\" (\"CHARSET\" \"utf-8\") NIL NIL \"7BIT\" 42 3 NIL NIL NIL NIL)";
const HTML: &str = "(\"text\" \"html\" (\"charset\" \"utf-8\") NIL NIL \"quoted-printable\" 900 20 NIL NIL NIL NIL)";

#[test]
fn a_single_part_mail_is_section_one() {
    let found = read(PLAIN);
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].section, "1");
    assert_eq!(found[0].mime_type, "text/plain");
    assert_eq!(found[0].size, 42);
    assert_eq!(found[0].param("charset").as_deref(), Some("utf-8"));
    assert_eq!(found[0].filename(), None);
}

#[test]
fn nested_parts_get_their_sections_and_attachments_their_names() {
    let pdf = "(\"application\" \"pdf\" (\"name\" \"x\") NIL NIL \"base64\" 7800 NIL (\"attachment\" (\"filename*\" \"utf-8''Fattura%20d%C3%A9c.pdf\")) NIL NIL)";
    let found = read(&format!(
        "(({PLAIN} {HTML} \"alternative\" (\"boundary\" \"b\") NIL NIL) {pdf} \"mixed\" NIL NIL NIL)"
    ));
    let sections: Vec<&str> = found.iter().map(|leaf| leaf.section.as_str()).collect();
    assert_eq!(sections, vec!["1.1", "1.2", "2"]);
    assert_eq!(
        text_leaf(&found).map(|leaf| leaf.section.as_str()),
        Some("1.1")
    );
    assert!(found[2].is_attached);
    assert_eq!(found[2].filename().as_deref(), Some("Fattura d\u{e9}c.pdf"));
}

#[test]
fn html_is_the_body_only_when_no_plain_part_stands() {
    let attached = "(\"text\" \"plain\" NIL NIL NIL \"7bit\" 10 1 NIL (\"attachment\" (\"filename*0\" \"no\" \"filename*1\" \"te.txt\")) NIL)";
    let found = read(&format!("({attached} {HTML} \"mixed\")"));
    assert_eq!(
        text_leaf(&found).map(|leaf| leaf.section.as_str()),
        Some("2")
    );
    assert_eq!(found[0].filename().as_deref(), Some("note.txt"));
}

#[test]
fn a_forwarded_mail_is_one_part_and_a_broken_structure_is_empty() {
    let forwarded = "(\"message\" \"rfc822\" NIL NIL NIL \"7bit\" 99 (NIL NIL) (\"text\" \"plain\") 4 NIL (\"attachment\" (\"filename\" \"=?utf-8?q?Inoltro=C3=A0.eml?=\")))";
    let found = read(forwarded);
    assert_eq!(found[0].mime_type, "message/rfc822");
    assert_eq!(found[0].filename().as_deref(), Some("Inoltro\u{e0}.eml"));
    assert!(read("()").is_empty());
    assert!(read("((()))").is_empty());
}

#[test]
fn a_flood_of_parts_is_capped() {
    let many = PLAIN.repeat(150);
    assert_eq!(read(&format!("({many} \"mixed\")")).len(), MAX_PARTS);
}

#[test]
fn an_empty_plain_part_gives_way_to_the_html_one() {
    let blank = "(\"text\" \"plain\" NIL NIL NIL \"7bit\" 2 1 NIL NIL NIL NIL)";
    let found = read(&format!("({blank} {HTML} \"alternative\" NIL NIL NIL)"));
    assert_eq!(
        text_leaf(&found).map(|leaf| leaf.section.as_str()),
        Some("2")
    );
    let found = read(blank);
    assert_eq!(
        text_leaf(&found).map(|leaf| leaf.section.as_str()),
        Some("1")
    );
}

fn formatted(text: &str) -> Option<String> {
    formatted_leaf(&read(text)).map(|leaf| leaf.section.clone())
}

#[test]
fn the_formatted_part_is_the_one_html_version_of_the_plain_part() {
    let attached = "(\"text\" \"html\" NIL NIL NIL \"7bit\" 900 1 NIL (\"attachment\" NIL) NIL)";
    for (structure, expected) in [
        (
            format!("({PLAIN} {HTML} \"ALTERNATIVE\" NIL NIL NIL)"),
            Some("2"),
        ),
        (
            format!("(({PLAIN} ({HTML} \"related\") \"alternative\") {attached} \"mixed\")"),
            Some("1.2.1"),
        ),
        (format!("({PLAIN} {HTML} \"mixed\" NIL NIL NIL)"), None),
        (
            format!("({PLAIN} ({HTML} {HTML} \"mixed\") \"alternative\")"),
            None,
        ),
        (format!("({PLAIN} {attached} \"alternative\")"), None),
        (
            format!("(({PLAIN} \"alternative\") {HTML} \"mixed\")"),
            None,
        ),
        (HTML.to_string(), None),
        (PLAIN.to_string(), None),
    ] {
        assert_eq!(formatted(&structure).as_deref(), expected, "{structure}");
    }
}
