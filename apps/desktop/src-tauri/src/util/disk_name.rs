const IGNORED: [char; 17] = [
    '\u{ad}', '\u{200b}', '\u{200c}', '\u{200d}', '\u{200e}', '\u{200f}', '\u{202a}', '\u{202b}',
    '\u{202c}', '\u{202d}', '\u{202e}', '\u{2060}', '\u{206a}', '\u{206b}', '\u{206c}', '\u{206d}',
    '\u{feff}',
];

pub(crate) fn as_the_disk_reads(name: &str) -> String {
    let read: String = name
        .chars()
        .filter(|letter| !IGNORED.contains(letter))
        .flat_map(char::to_uppercase)
        .flat_map(char::to_lowercase)
        .collect();
    super::composed_name::composed(&read)
}

#[cfg(test)]
mod tests {
    use super::as_the_disk_reads;

    #[test]
    fn letters_a_disk_takes_for_the_same_read_the_same() {
        for written in [
            ".mcp.json",
            ".MCP.JSON",
            ".mcp.j\u{17f}on",
            ".mcp.\u{200c}json",
        ] {
            assert_eq!(as_the_disk_reads(written), ".mcp.json", "{written}");
        }
        assert_eq!(as_the_disk_reads(".hus\u{212a}y"), ".husky");
        assert_eq!(as_the_disk_reads(".con\u{fb01}g"), ".config");
        assert_ne!(as_the_disk_reads(".mcp.jso"), ".mcp.json");
    }
}
