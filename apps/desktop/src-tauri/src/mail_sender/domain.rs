use super::failure::SenderFailure;

const MAX_DOMAIN_LEN: usize = 253;
const MAX_LABEL_LEN: usize = 63;

const LOCAL_SUFFIXES: &[&str] = &["localhost", "local", "internal", "arpa"];

const TWO_LEVEL_SUFFIXES: &[&str] = &[
    "ac.uk", "co.uk", "gov.uk", "ltd.uk", "me.uk", "net.uk", "org.uk", "plc.uk", "com.au",
    "edu.au", "gov.au", "net.au", "org.au", "co.nz", "net.nz", "org.nz", "ac.jp", "co.jp", "ne.jp",
    "or.jp", "co.kr", "or.kr", "co.in", "net.in", "org.in", "com.br", "net.br", "org.br", "com.ar",
    "com.mx", "com.co", "com.pe", "com.tr", "com.cn", "net.cn", "org.cn", "com.hk", "com.tw",
    "com.sg", "com.my", "com.ph", "com.vn", "co.id", "co.th", "co.il", "co.za", "com.ng", "com.eg",
    "com.sa", "com.pl", "com.ua", "com.cy", "com.mt", "co.ke",
];

#[derive(Clone, Debug, PartialEq, Eq)]
pub(super) struct Domain(String);

impl Domain {
    pub(super) fn parse(value: &str) -> Result<Self, SenderFailure> {
        let name = value.to_ascii_lowercase();
        if !is_usable(&name) {
            return Err(SenderFailure::Refused(
                "that is not a domain name that can be looked up".to_string(),
            ));
        }
        Ok(Self(name))
    }

    pub(super) fn as_str(&self) -> &str {
        &self.0
    }

    pub(super) fn organizational(&self) -> Domain {
        let labels: Vec<&str> = self.0.split('.').collect();
        let last_two = labels[labels.len().saturating_sub(2)..].join(".");
        let kept = 2 + usize::from(TWO_LEVEL_SUFFIXES.contains(&last_two.as_str()));
        Domain(labels[labels.len().saturating_sub(kept)..].join("."))
    }
}

fn is_label(label: &str) -> bool {
    !label.is_empty()
        && label.len() <= MAX_LABEL_LEN
        && !label.starts_with('-')
        && !label.ends_with('-')
        && label
            .bytes()
            .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'-')
}

fn is_usable(name: &str) -> bool {
    if name.len() > MAX_DOMAIN_LEN || TWO_LEVEL_SUFFIXES.contains(&name) {
        return false;
    }
    let labels: Vec<&str> = name.split('.').collect();
    if labels.len() < 2 || !labels.iter().all(|label| is_label(label)) {
        return false;
    }
    let ending = labels[labels.len() - 1];
    ending.bytes().any(|byte| byte.is_ascii_lowercase()) && !LOCAL_SUFFIXES.contains(&ending)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_plain_name_is_lowered_and_kept() {
        assert_eq!(
            Domain::parse("Mail.Acme.Example").unwrap().as_str(),
            "mail.acme.example"
        );
    }

    #[test]
    fn what_is_not_a_public_name_is_refused() {
        for name in [
            "",
            "acme",
            "127.0.0.1",
            "[::1]",
            "acme.example.",
            "a..example",
            "-acme.example",
            "acme.example/path",
            "acme.example:443",
            "user@acme.example",
            "harborline.localhost",
            "printer.local",
            "db.internal",
            "1.0.0.127.in-addr.arpa",
            "co.uk",
            "caf\u{e9}.example",
        ] {
            assert!(Domain::parse(name).is_err(), "accepted {name}");
        }
        assert!(Domain::parse(&format!("{}.example", "a".repeat(64))).is_err());
        assert!(Domain::parse(&format!("{}example", "a.".repeat(130))).is_err());
    }

    #[test]
    fn the_organizational_domain_keeps_two_labels_or_three() {
        let of = |name: &str| Domain::parse(name).unwrap().organizational();
        assert_eq!(of("news.mail.acme.example").as_str(), "acme.example");
        assert_eq!(of("acme.example").as_str(), "acme.example");
        assert_eq!(of("news.northwind.co.uk").as_str(), "northwind.co.uk");
        assert_eq!(of("northwind.co.uk").as_str(), "northwind.co.uk");
    }
}
