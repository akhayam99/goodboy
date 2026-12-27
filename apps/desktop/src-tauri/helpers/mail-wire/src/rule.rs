pub const APP_ID: &str = "com.goodboy.desktop.prova";
pub const MAIL_ID: &str = "com.goodboy.desktop.prova.mail";
pub const TEAM: &str = "M3R9H4QX65";

const DEVELOPER_ID: &str = "anchor apple generic \
and certificate 1[field.1.2.840.113635.100.6.2.6] exists \
and certificate leaf[field.1.2.840.113635.100.6.1.13] exists";

fn signed_by_us(id: &str) -> String {
    format!("identifier \"{id}\" and {DEVELOPER_ID} and certificate leaf[subject.OU] = \"{TEAM}\"")
}

pub fn apples_mail_rule() -> String {
    "identifier \"com.apple.mail\" and anchor apple".to_string()
}

pub fn app_rule() -> String {
    signed_by_us(APP_ID)
}

pub fn mail_rule() -> String {
    signed_by_us(MAIL_ID)
}

const NAME_START: &str = "com.goodboy.desktop.prova.mail.line.";
const NAME_HEX: usize = 32;

pub fn line_name(secret: u128) -> String {
    format!("{NAME_START}{secret:032x}")
}

pub fn is_line_name(name: &str) -> bool {
    name.strip_prefix(NAME_START).is_some_and(|rest| {
        rest.len() == NAME_HEX
            && rest
                .bytes()
                .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_side_asks_for_its_own_identifier_and_our_team() {
        assert!(app_rule().starts_with("identifier \"com.goodboy.desktop.prova\" and "));
        assert!(mail_rule().starts_with("identifier \"com.goodboy.desktop.prova.mail\" and "));
        for rule in [app_rule(), mail_rule()] {
            assert!(rule.ends_with("certificate leaf[subject.OU] = \"M3R9H4QX65\""));
            assert!(rule.contains("anchor apple generic"));
        }
    }

    #[test]
    fn only_a_name_of_ours_is_looked_up() {
        assert!(is_line_name(&line_name(7)));
        for name in [
            "",
            "com.apple.mail",
            "com.goodboy.desktop.prova.mail.line.",
            "com.goodboy.desktop.prova.mail.line.0123",
            "com.goodboy.desktop.prova.mail.line.0123456789ABCDEF0123456789ABCDEF",
            "com.goodboy.desktop.prova.mail.line.0123456789abcdef0123456789abcdef0",
        ] {
            assert!(!is_line_name(name), "{name}");
        }
    }
}
