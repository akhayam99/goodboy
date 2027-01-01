#[cfg(target_os = "macos")]
pub(crate) fn composed(name: &str) -> String {
    if name.is_ascii() || name.contains('\0') {
        return name.to_string();
    }
    crate::platform::composed_text::composed_by_the_system(name).unwrap_or_else(|| name.to_string())
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn composed(name: &str) -> String {
    name.to_string()
}

pub(crate) fn is_composed_alike(left: &str, right: &str) -> bool {
    left == right || composed(left) == composed(right)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_accent_written_apart_is_one_name_on_a_mac_only() {
        for (joined, apart) in [
            ("Citt\u{e0}.md", "Citta\u{300}.md"),
            ("\u{c5}ngstr\u{f6}m", "A\u{30a}ngstro\u{308}m"),
            ("\u{ac00}", "\u{1100}\u{1161}"),
        ] {
            assert_eq!(is_composed_alike(joined, apart), cfg!(target_os = "macos"));
            assert!(is_composed_alike(apart, apart));
        }
    }

    #[test]
    fn another_letter_or_another_case_stays_another_name() {
        for (left, right) in [
            ("Citt\u{e0}.md", "Citta.md"),
            ("Citt\u{e0}.md", "CITTA\u{300}.md"),
            ("\u{fb01}g", "fig"),
            ("a\0\u{e0}", "a\0a\u{300}"),
        ] {
            assert!(!is_composed_alike(left, right), "{left:?} {right:?}");
        }
        assert_eq!(composed("ledger \u{1f436}.md"), "ledger \u{1f436}.md");
    }
}
