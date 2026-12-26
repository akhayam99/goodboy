use super::error::MailError;

const MAX_HOST_BYTES: usize = 253;
const MAX_ADDRESS_BYTES: usize = 254;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Endpoint {
    pub host: String,
    pub port: u16,
}

fn is_label(label: &str) -> bool {
    !label.is_empty()
        && label.len() <= 63
        && !label.starts_with('-')
        && !label.ends_with('-')
        && label
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
}

pub(crate) fn checked_endpoint(host: &str, port: u16) -> Result<Endpoint, MailError> {
    let host = host.trim().to_ascii_lowercase();
    let is_name = host.len() <= MAX_HOST_BYTES
        && host.contains('.')
        && host.split('.').all(is_label)
        && !host
            .rsplit('.')
            .next()
            .is_some_and(|last| last.bytes().all(|byte| byte.is_ascii_digit()));
    if !is_name {
        return Err(MailError::Refused(
            "use the plain host name of the mail server".to_string(),
        ));
    }
    if port == 0 {
        return Err(MailError::Refused(
            "use the port of the mail server".to_string(),
        ));
    }
    Ok(Endpoint { host, port })
}

pub(crate) fn checked_address(address: &str) -> Result<String, MailError> {
    let address = address.trim();
    let refused = || MailError::Refused("use one plain mail address".to_string());
    let is_plain = address.len() <= MAX_ADDRESS_BYTES
        && !address.chars().any(|character| {
            character.is_whitespace()
                || character.is_control()
                || matches!(
                    character,
                    '<' | '>' | '(' | ')' | '[' | ']' | ',' | ';' | ':' | '"' | '\\'
                )
        });
    let (local, domain) = address.split_once('@').ok_or_else(refused)?;
    if !is_plain || local.is_empty() || domain.is_empty() || domain.contains('@') {
        return Err(refused());
    }
    Ok(address.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_plain_host_name_and_a_real_port_pass() {
        assert_eq!(
            checked_endpoint(" IMAP.Acme.Example ", 993).unwrap(),
            Endpoint {
                host: "imap.acme.example".to_string(),
                port: 993
            }
        );
        for host in [
            "",
            "localhost",
            "127.0.0.1",
            "imaps://imap.acme.example",
            "imap.acme.example:993",
            "imap.acme.example/x",
            "imap..example",
            "-imap.acme.example",
            "imap.acme.example\r\n",
            "a b.example",
            "::1",
        ] {
            let found = checked_endpoint(host, 993);
            if host.ends_with("\r\n") {
                assert_eq!(found.unwrap().host, "imap.acme.example");
                continue;
            }
            assert!(matches!(found, Err(MailError::Refused(_))), "{host}");
        }
        assert!(checked_endpoint("imap.acme.example", 0).is_err());
    }

    #[test]
    fn one_plain_address_is_accepted_and_nothing_else() {
        assert_eq!(
            checked_address(" ana@acme.example ").unwrap(),
            "ana@acme.example"
        );
        for address in [
            "",
            "ana",
            "@acme.example",
            "ana@",
            "a@b@c.example",
            "Ana <ana@acme.example>",
            "ana@acme.example, bo@acme.example",
            "ana@acme.example\r\nBcc: eve@cascadia.example",
        ] {
            assert!(checked_address(address).is_err(), "{address}");
        }
    }
}
