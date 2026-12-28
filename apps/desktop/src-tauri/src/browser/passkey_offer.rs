use serde::Serialize;

use super::guard;
use super::passkey_rp::PageFrame;

pub(crate) const OFFER_SITE: &str = "google.com";
pub(crate) const ADD_PASSKEY_URL: &str = "https://myaccount.google.com/signinoptions/passkeys";
const SIGN_IN_ORIGIN: &str = "https://accounts.google.com";
const ACCOUNT_HOST: &str = "myaccount.google.com";
const ADD_PASSKEY_PATH: &str = "/signinoptions/passkeys";
const ACCOUNT_PATHS: [&str; 2] = ["/", "/security"];
const SIGNED_IN_FOLDERS: [(&str, &str); 2] = [
    ("mail.google.com", "/mail/"),
    ("drive.google.com", "/drive/"),
];

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PasskeyOffer {
    pub(crate) site: &'static str,
    pub(crate) url: &'static str,
}

pub(crate) const OFFER: PasskeyOffer = PasskeyOffer {
    site: OFFER_SITE,
    url: ADD_PASSKEY_URL,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Landing {
    Unknown,
    SignedIn,
    AddPage,
}

pub(crate) fn is_offer_sign_in(frame: &PageFrame) -> bool {
    frame.is_main && frame.origin() == SIGN_IN_ORIGIN
}

pub(crate) fn is_offer_site(frame: &PageFrame) -> bool {
    frame.host == OFFER_SITE || frame.host.ends_with(".google.com")
}

pub(crate) fn landing_of(url: &str) -> Landing {
    let Some(page) = guard::parse_address(url) else {
        return Landing::Unknown;
    };
    if page.scheme() != "https" || page.port().is_some() {
        return Landing::Unknown;
    }
    let host = page.host_str().unwrap_or_default();
    let path = page.path();
    if host == ACCOUNT_HOST && path == ADD_PASSKEY_PATH {
        return Landing::AddPage;
    }
    let is_account_page = host == ACCOUNT_HOST && ACCOUNT_PATHS.contains(&path);
    let is_in_folder = SIGNED_IN_FOLDERS
        .iter()
        .any(|(known, folder)| host == *known && path.starts_with(folder));
    match is_account_page || is_in_folder {
        true => Landing::SignedIn,
        false => Landing::Unknown,
    }
}

#[cfg(test)]
mod tests {
    use super::super::passkey_ceremony::test_support::page;
    use super::*;

    #[test]
    fn knows_the_pages_the_site_serves_only_to_someone_signed_in() {
        for url in [
            "https://myaccount.google.com/",
            "https://myaccount.google.com/?utm_source=sign_in",
            "https://myaccount.google.com/security",
            "https://mail.google.com/mail/u/0/#inbox",
            "https://drive.google.com/drive/my-drive",
        ] {
            assert_eq!(landing_of(url), Landing::SignedIn, "{url}");
        }
        assert_eq!(landing_of(ADD_PASSKEY_URL), Landing::AddPage);
    }

    #[test]
    fn says_nothing_of_a_page_that_is_public_a_sign_in_or_a_lookalike() {
        for url in [
            "https://myaccount.google.com/intro",
            "https://myaccount.google.com/intro/security",
            "https://accounts.google.com/v3/signin/challenge/pwd",
            "https://calendar.google.com/calendar/u/0/r",
            "https://www.google.com/",
            "https://mail.google.com/",
            "http://mail.google.com/mail/u/0/",
            "https://mail.google.com:8443/mail/u/0/",
            "https://mail.google.com.acme.test/mail/u/0/",
            "https://mail-google.com/mail/u/0/",
            "https://mail.g\u{43e}\u{43e}gle.com/mail/u/0/",
            "https://mail.google.com@acme.test/mail/u/0/",
            "https://acme.test/mail.google.com/mail/",
            "about:blank",
            "",
        ] {
            assert_eq!(landing_of(url), Landing::Unknown, "{url}");
        }
    }

    #[test]
    fn only_the_main_frame_of_the_real_sign_in_host_counts() {
        assert!(is_offer_sign_in(&page("accounts.google.com")));
        for host in [
            "google.com",
            "accounts.google.com.acme.test",
            "accounts-google.com",
            "myaccount.google.com",
        ] {
            assert!(!is_offer_sign_in(&page(host)), "{host}");
        }
        assert!(is_offer_site(&page("myaccount.google.com")));
        assert!(!is_offer_site(&page("notgoogle.com")));
        assert!(!is_offer_site(&page("google.com.acme.test")));
        let mut inner = page("accounts.google.com");
        inner.is_main = false;
        assert!(!is_offer_sign_in(&inner));
        let mut plain = page("accounts.google.com");
        plain.scheme = "http".to_string();
        assert!(!is_offer_sign_in(&plain));
    }
}
