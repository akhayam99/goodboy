use thiserror::Error;

#[cfg(windows)]
pub(super) const KEY_STORE: &str = "Windows Credential Manager";
#[cfg(not(windows))]
pub(super) const KEY_STORE: &str = "the Keychain";

#[cfg(windows)]
const ONLY_ON_MACOS: &str = "system calendars are only read on macOS";
#[cfg(not(windows))]
const ONLY_ON_MACOS: &str = "calendars on this Mac are only read on macOS";

#[derive(Debug, Clone, Error, PartialEq, Eq)]
pub(crate) enum CalendarError {
    #[error("{0}")]
    Refused(String),
    #[error("calendar access is off for Goodboy, so allow it in System Settings")]
    NoAccess,
    #[error("{ONLY_ON_MACOS}")]
    Unsupported,
    #[error("{0}")]
    Fetch(String),
    #[error("{0}")]
    Parse(String),
    #[error("{KEY_STORE} refused the calendar link: {0}")]
    Keychain(String),
    #[error("{0}")]
    Failed(String),
}

impl CalendarError {
    pub(crate) fn kind(&self) -> &'static str {
        match self {
            CalendarError::Refused(_) => "refused",
            CalendarError::NoAccess => "no_access",
            CalendarError::Unsupported => "unsupported",
            CalendarError::Fetch(_) => "fetch",
            CalendarError::Parse(_) => "parse",
            CalendarError::Keychain(_) => "keychain",
            CalendarError::Failed(_) => "failed",
        }
    }
}

crate::util::impl_error_serialize!(CalendarError);

#[cfg(test)]
mod tests {
    use super::CalendarError;
    use crate::integrations::http::test_support::assert_error_shape;

    #[test]
    #[cfg(not(windows))]
    fn a_mac_and_linux_keep_the_words_they_had() {
        assert_eq!(
            CalendarError::Keychain("locked".to_string()).to_string(),
            "the Keychain refused the calendar link: locked"
        );
        assert_eq!(
            CalendarError::Unsupported.to_string(),
            "calendars on this Mac are only read on macOS"
        );
    }

    #[test]
    #[cfg(windows)]
    fn windows_names_its_own_key_store_and_no_mac() {
        assert_eq!(
            CalendarError::Keychain("locked".to_string()).to_string(),
            "Windows Credential Manager refused the calendar link: locked"
        );
        assert!(!CalendarError::Unsupported.to_string().contains("Mac"));
    }

    #[test]
    fn every_error_serializes_to_a_kind_and_a_message() {
        for (error, kind) in [
            (CalendarError::Refused("bad".to_string()), "refused"),
            (CalendarError::NoAccess, "no_access"),
            (CalendarError::Unsupported, "unsupported"),
            (CalendarError::Fetch("down".to_string()), "fetch"),
            (CalendarError::Parse("broken".to_string()), "parse"),
            (CalendarError::Keychain("locked".to_string()), "keychain"),
            (CalendarError::Failed("lost".to_string()), "failed"),
        ] {
            assert_error_shape(&error, kind);
        }
    }
}
