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
        .ok()
        .and_then(|parsed| parsed.host_str().map(is_listed))
        .unwrap_or(false)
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
