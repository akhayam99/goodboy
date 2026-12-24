use tauri::Url;

const SIGN_IN_HOSTS: &[&str] = &[
    "accounts.google.com",
    "login.microsoftonline.com",
    "login.live.com",
    "appleid.apple.com",
    "id.atlassian.com",
    "login.yahoo.com",
    "signin.aws.amazon.com",
    "login.salesforce.com",
    "okta.com",
    "auth0.com",
    "onelogin.com",
    "login.gov",
];

const SIGN_IN_NAMES: &[&str] = &[
    "login",
    "log-in",
    "signin",
    "sign-in",
    "sign_in",
    "sso",
    "two-factor",
    "two_factor",
    "2fa",
    "mfa",
    "otp",
];

fn is_sign_in_name(name: &str) -> bool {
    SIGN_IN_NAMES
        .iter()
        .any(|known| name.eq_ignore_ascii_case(known))
}

fn is_named_sign_in(url: &Url) -> bool {
    let first_label = url.host_str().and_then(|host| host.split('.').next());
    first_label.is_some_and(is_sign_in_name)
        || url
            .path_segments()
            .is_some_and(|mut segments| segments.any(is_sign_in_name))
}

fn is_listed(host: &str) -> bool {
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    SIGN_IN_HOSTS
        .iter()
        .any(|listed| host == *listed || host.ends_with(&format!(".{listed}")))
}

pub(crate) fn is_sign_in_page(url: &str, has_visible_password: bool) -> bool {
    if has_visible_password {
        return true;
    }
    Url::parse(url)
        .is_ok_and(|parsed| parsed.host_str().is_some_and(is_listed) || is_named_sign_in(&parsed))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_page_with_a_visible_password_field_is_a_sign_in_page() {
        assert!(is_sign_in_page("https://acme.test/orders", true));
        assert!(!is_sign_in_page("https://acme.test/orders", false));
    }

    #[test]
    fn a_listed_sign_in_host_is_a_sign_in_page_with_or_without_a_field() {
        for url in [
            "https://accounts.google.com/v3/signin",
            "https://login.microsoftonline.com/common/oauth2",
            "https://acme.okta.com/login",
            "https://northwind.auth0.com/u/login",
            "https://ACCOUNTS.GOOGLE.COM./x",
        ] {
            assert!(is_sign_in_page(url, false), "{url}");
        }
    }

    #[test]
    fn a_host_or_a_path_named_after_a_sign_in_is_a_sign_in_page() {
        for url in [
            "https://login.acme.test/",
            "https://SSO.acme.test/start",
            "https://acme.test/login",
            "https://acme.test/Signin/",
            "https://acme.test/users/sign-in?next=/orders",
            "https://acme.test/sessions/two-factor/app",
            "https://acme.test/mfa",
            "https://acme.test/users/sign_in",
            "https://acme.test/log-in",
            "https://acme.test/account/2fa",
            "https://acme.test/two_factor",
            "https://acme.test/otp",
        ] {
            assert!(is_sign_in_page(url, false), "{url}");
        }
    }

    #[test]
    fn a_word_inside_another_word_or_a_console_name_is_not_a_sign_in_page() {
        for url in [
            "https://auth.acme.test/",
            "https://accounts.acme.test/",
            "https://acme.test/auth/accounts",
            "https://acme.test/login-history",
            "https://acme.test/blogin",
            "https://app.login.acme.test/",
            "https://acme.test/orders?next=/login#/login",
        ] {
            assert!(!is_sign_in_page(url, false), "{url}");
        }
    }

    #[test]
    fn a_look_alike_host_is_not_listed() {
        for url in [
            "https://notokta.com/x",
            "https://accounts.google.com.acme.test/x",
            "https://acme.test/accounts.google.com",
            "not a url",
        ] {
            assert!(!is_sign_in_page(url, false), "{url}");
        }
    }
}
