use thiserror::Error;

#[derive(Debug, Clone, Error, PartialEq, Eq)]
pub(crate) enum MailError {
    #[error("{0} refused the sign in")]
    SignInRefused(String),
    #[error("{0}")]
    HostRefused(String),
    #[error("{0}")]
    Network(String),
    #[error("{0} took too long to answer")]
    Timeout(String),
    #[error("{0}")]
    Keychain(String),
    #[error("{0}")]
    MacDenied(String),
    #[error("{0}")]
    MacExposed(String),
    #[error("{0}")]
    MacUnchecked(String),
    #[error("{0}")]
    MacMail(String),
    #[error("{0}")]
    MacClosed(String),
    #[error("{0}")]
    MacGone(String),
    #[error("{0}")]
    Refused(String),
    #[error("{0}")]
    Failed(String),
}

impl MailError {
    pub(crate) fn kind(&self) -> &'static str {
        match self {
            MailError::SignInRefused(_) => "sign_in_refused",
            MailError::HostRefused(_) => "host_refused",
            MailError::Network(_) => "network",
            MailError::Timeout(_) => "timeout",
            MailError::Keychain(_) => "keychain",
            MailError::MacDenied(_) => "mac_denied",
            MailError::MacExposed(_) => "mac_exposed",
            MailError::MacUnchecked(_) => "mac_unchecked",
            MailError::MacMail(_) => "mac_mail",
            MailError::MacClosed(_) => "mac_closed",
            MailError::MacGone(_) => "mac_gone",
            MailError::Refused(_) => "refused",
            MailError::Failed(_) => "failed",
        }
    }
}

crate::util::impl_error_serialize!(MailError);

#[cfg(test)]
mod tests {
    use super::MailError;
    use crate::integrations::http::test_support::assert_error_shape;

    #[test]
    fn every_error_serializes_to_a_kind_the_webview_knows() {
        let wire_types = include_str!("../../../../../packages/types/src/mail.ts");
        for (error, kind) in [
            (
                MailError::SignInRefused("imap.acme.example".to_string()),
                "sign_in_refused",
            ),
            (MailError::HostRefused("no".to_string()), "host_refused"),
            (MailError::Network("down".to_string()), "network"),
            (
                MailError::Timeout("imap.acme.example".to_string()),
                "timeout",
            ),
            (MailError::Keychain("locked".to_string()), "keychain"),
            (MailError::MacDenied("no".to_string()), "mac_denied"),
            (MailError::MacExposed("open".to_string()), "mac_exposed"),
            (
                MailError::MacUnchecked("unknown".to_string()),
                "mac_unchecked",
            ),
            (MailError::MacMail("slow".to_string()), "mac_mail"),
            (MailError::MacClosed("closed".to_string()), "mac_closed"),
            (MailError::MacGone("gone".to_string()), "mac_gone"),
            (MailError::Refused("bad".to_string()), "refused"),
            (MailError::Failed("lost".to_string()), "failed"),
        ] {
            assert_error_shape(&error, kind);
            assert!(wire_types.contains(&format!("'{kind}',")), "{kind}");
        }
    }
}
