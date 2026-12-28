use thiserror::Error;

#[derive(Debug, Clone, Error, PartialEq, Eq)]
pub(crate) enum MailError {
    #[error("{0} refused the sign in")]
    SignInRefused(String),
    #[error("IMAP is off for this account on {0}")]
    ImapOff(String),
    #[error("the organization of this account does not allow {0}")]
    OrgRefused(String),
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
    MacBusy(String),
    #[error("{0}")]
    MacGone(String),
    #[error("{0}")]
    MacFolder(String),
    #[error("{0}")]
    MacLoading(String),
    #[error("{0}")]
    Refused(String),
    #[error("{0}")]
    Failed(String),
}

impl MailError {
    pub(crate) fn kind(&self) -> &'static str {
        match self {
            MailError::SignInRefused(_) => "sign_in_refused",
            MailError::ImapOff(_) => "imap_off",
            MailError::OrgRefused(_) => "org_refused",
            MailError::HostRefused(_) => "host_refused",
            MailError::Network(_) => "network",
            MailError::Timeout(_) => "timeout",
            MailError::Keychain(_) => "keychain",
            MailError::MacDenied(_) => "mac_denied",
            MailError::MacExposed(_) => "mac_exposed",
            MailError::MacUnchecked(_) => "mac_unchecked",
            MailError::MacMail(_) => "mac_mail",
            MailError::MacClosed(_) => "mac_closed",
            MailError::MacBusy(_) => "mac_busy",
            MailError::MacGone(_) => "mac_gone",
            MailError::MacFolder(_) => "mac_folder",
            MailError::MacLoading(_) => "mac_loading",
            MailError::Refused(_) => "refused",
            MailError::Failed(_) => "failed",
        }
    }

    pub(crate) fn is_sign_in_refusal(&self) -> bool {
        matches!(
            self,
            MailError::SignInRefused(_) | MailError::ImapOff(_) | MailError::OrgRefused(_)
        )
    }

    pub(crate) fn is_of_one_folder(&self) -> bool {
        matches!(
            self,
            MailError::MacFolder(_) | MailError::MacLoading(_) | MailError::MacMail(_)
        )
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
            (
                MailError::ImapOff("imap.acme.example".to_string()),
                "imap_off",
            ),
            (
                MailError::OrgRefused("imap.acme.example".to_string()),
                "org_refused",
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
            (MailError::MacBusy("busy".to_string()), "mac_busy"),
            (MailError::MacGone("gone".to_string()), "mac_gone"),
            (MailError::MacFolder("moved".to_string()), "mac_folder"),
            (MailError::MacLoading("early".to_string()), "mac_loading"),
            (MailError::Refused("bad".to_string()), "refused"),
            (MailError::Failed("lost".to_string()), "failed"),
        ] {
            assert_error_shape(&error, kind);
            assert!(wire_types.contains(&format!("'{kind}',")), "{kind}");
        }
    }
}
