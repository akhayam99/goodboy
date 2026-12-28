const HTTPS: &str = "https";
const HTTP: &str = "http";
const LOOPBACK_HOSTS: [&str; 3] = ["localhost", "127.0.0.1", "::1"];
const MAX_DOMAIN_BYTES: usize = 253;
const MAX_LABEL_BYTES: usize = 63;

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct PageFrame {
    pub(crate) is_main: bool,
    pub(crate) scheme: String,
    pub(crate) host: String,
    pub(crate) port: u16,
}

impl PageFrame {
    fn default_port(&self) -> u16 {
        match self.scheme.as_str() {
            HTTPS => 443,
            HTTP => 80,
            _ => 0,
        }
    }

    fn bare_host(&self) -> &str {
        self.host.trim_start_matches('[').trim_end_matches(']')
    }

    pub(crate) fn origin(&self) -> String {
        let host = match self.bare_host().contains(':') {
            true => format!("[{}]", self.bare_host()),
            false => self.host.clone(),
        };
        if self.port == 0 || self.port == self.default_port() {
            return format!("{}://{host}", self.scheme);
        }
        format!("{}://{host}:{}", self.scheme, self.port)
    }

    fn is_loopback(&self) -> bool {
        LOOPBACK_HOSTS.contains(&self.bare_host())
    }

    pub(crate) fn is_secure(&self, allows_loopback: bool) -> bool {
        if self.scheme == HTTPS {
            return is_domain(&self.host);
        }
        allows_loopback && self.scheme == HTTP && self.is_loopback()
    }
}

fn is_label(label: &str) -> bool {
    !label.is_empty()
        && label.len() <= MAX_LABEL_BYTES
        && label.bytes().all(|byte| {
            byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'-' || byte == b'_'
        })
}

fn is_domain(name: &str) -> bool {
    if name.is_empty() || name.len() > MAX_DOMAIN_BYTES {
        return false;
    }
    let is_numeric_end = name
        .rsplit('.')
        .next()
        .is_some_and(|last| last.bytes().all(|byte| byte.is_ascii_digit()));
    !is_numeric_end && name.split('.').all(is_label)
}

pub(crate) fn is_host_or_parent(name: &str, host: &str) -> bool {
    host.strip_suffix(name)
        .is_some_and(|rest| rest.is_empty() || rest.ends_with('.'))
}

pub(crate) fn rp_id_of(
    frame: &PageFrame,
    asked: Option<&str>,
    is_public_suffix: &dyn Fn(&str) -> bool,
) -> Option<String> {
    let host = frame.host.as_str();
    let Some(asked) = asked else {
        return Some(host.to_string());
    };
    if asked == host {
        return Some(host.to_string());
    }
    if !is_domain(asked) || !is_domain(host) || !asked.contains('.') {
        return None;
    }
    if !host.ends_with(&format!(".{asked}")) || is_public_suffix(asked) {
        return None;
    }
    Some(asked.to_string())
}

pub(crate) fn registrable_of(host: &str, is_public_suffix: &dyn Fn(&str) -> bool) -> String {
    if !is_domain(host) {
        return host.to_string();
    }
    let starts = std::iter::once(0).chain(host.match_indices('.').map(|(at, _)| at + 1));
    let suffixes: Vec<&str> = starts.map(|at| &host[at..]).collect();
    let widest_public = suffixes.iter().position(|suffix| is_public_suffix(suffix));
    let under_it = widest_public.and_then(|at| at.checked_sub(1)).unwrap_or(0);
    suffixes[under_it].to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    const PUBLIC: [&str; 4] = ["test", "co.test", "com", "pages.acme.test"];

    fn listed(name: &str) -> bool {
        PUBLIC.contains(&name)
    }

    fn frame(scheme: &str, host: &str, port: u16) -> PageFrame {
        PageFrame {
            is_main: true,
            scheme: scheme.to_string(),
            host: host.to_string(),
            port,
        }
    }

    fn rp(host: &str, asked: &str) -> Option<String> {
        rp_id_of(&frame("https", host, 0), Some(asked), &listed)
    }

    #[test]
    fn the_registrable_site_is_one_label_under_the_public_suffix() {
        let of = |host: &str| registrable_of(host, &listed);
        assert_eq!(of("login.harborline.test"), "harborline.test");
        assert_eq!(of("harborline.test"), "harborline.test");
        assert_eq!(of("a.b.northwind.co.test"), "northwind.co.test");
        assert_eq!(of("docs.pages.acme.test"), "docs.pages.acme.test");
        assert_eq!(of("pages.acme.test"), "pages.acme.test");
        assert_eq!(of("acme.test"), "acme.test");
        assert_eq!(of("test"), "test");
        assert_eq!(of("localhost"), "localhost");
        assert_eq!(of("127.0.0.1"), "127.0.0.1");
        assert_eq!(of(""), "");
        assert_eq!(
            registrable_of("login.harborline.test", &|_| true),
            "login.harborline.test"
        );
    }

    #[test]
    fn the_host_is_the_rp_id_when_the_page_names_none() {
        let page = frame("https", "login.harborline.test", 0);
        assert_eq!(
            rp_id_of(&page, None, &listed),
            Some("login.harborline.test".to_string())
        );
    }

    #[test]
    fn takes_the_host_itself_and_a_registrable_suffix() {
        assert_eq!(
            rp("login.harborline.test", "login.harborline.test"),
            Some("login.harborline.test".to_string())
        );
        assert_eq!(
            rp("login.harborline.test", "harborline.test"),
            Some("harborline.test".to_string())
        );
        assert_eq!(
            rp("a.b.northwind.co.test", "northwind.co.test"),
            Some("northwind.co.test".to_string())
        );
    }

    #[test]
    fn refuses_a_public_suffix_and_a_single_label() {
        assert_eq!(rp("harborline.test", "test"), None);
        assert_eq!(rp("northwind.co.test", "co.test"), None);
        assert_eq!(rp("cascadia.pages.acme.test", "pages.acme.test"), None);
        assert_eq!(rp("harborline.com", "com"), None);
    }

    #[test]
    fn refuses_another_site_and_a_suffix_that_is_not_a_whole_label() {
        assert_eq!(rp("harborline.test", "northwind.test"), None);
        assert_eq!(rp("harborline.test", "line.test"), None);
        assert_eq!(rp("harborline.test", "login.harborline.test"), None);
        assert_eq!(rp("evilharborline.test", "harborline.test"), None);
    }

    #[test]
    fn refuses_nasty_rp_ids() {
        let host = "login.harborline.test";
        for asked in [
            "",
            ".",
            "..",
            ".harborline.test",
            "harborline.test.",
            "harborline..test",
            "harborline.test/login",
            "harborline.test:443",
            "user@harborline.test",
            "https://harborline.test",
            "HARBORLINE.TEST",
            "Harborline.test",
            " harborline.test",
            "harborline.test ",
            "harborline.test\n",
            "h\u{e0}rborline.test",
            "harborline.test\u{0}",
            "harborline.test#x",
            "harborline.test?x",
            "*.harborline.test",
        ] {
            assert_eq!(rp(host, asked), None, "{asked:?}");
        }
        let long = format!("{}.harborline.test", "a".repeat(64));
        assert_eq!(rp(&format!("login.{long}"), &long), None);
    }

    #[test]
    fn an_address_host_takes_only_itself() {
        assert_eq!(rp("10.0.0.1", "0.0.1"), None);
        assert_eq!(rp("10.0.0.1", "0.1"), None);
        assert_eq!(rp("10.0.0.1", "10.0.0.1"), Some("10.0.0.1".to_string()));
    }

    #[test]
    fn a_host_the_engine_did_not_lowercase_takes_only_itself() {
        assert_eq!(rp("Login.Harborline.test", "harborline.test"), None);
    }

    #[test]
    fn with_no_list_every_suffix_is_refused() {
        let page = frame("https", "login.harborline.test", 0);
        assert_eq!(rp_id_of(&page, Some("harborline.test"), &|_| true), None);
        assert_eq!(
            rp_id_of(&page, Some("login.harborline.test"), &|_| true),
            Some("login.harborline.test".to_string())
        );
    }

    #[test]
    fn only_https_on_a_name_is_secure_outside_a_debug_build() {
        assert!(frame("https", "harborline.test", 0).is_secure(false));
        assert!(!frame("http", "harborline.test", 0).is_secure(false));
        assert!(!frame("http", "harborline.test", 0).is_secure(true));
        assert!(!frame("https", "10.0.0.1", 0).is_secure(true));
        assert!(!frame("https", "", 0).is_secure(true));
        assert!(!frame("http", "localhost", 4173).is_secure(false));
        assert!(!frame("about", "", 0).is_secure(true));
        assert!(!frame("data", "", 0).is_secure(true));
        assert!(!frame("gblocal", "localhost", 0).is_secure(true));
    }

    #[test]
    fn loopback_on_http_is_secure_in_a_debug_build_only() {
        assert!(frame("http", "localhost", 4173).is_secure(true));
        assert!(frame("http", "127.0.0.1", 4173).is_secure(true));
        assert!(frame("http", "::1", 4173).is_secure(true));
        assert!(!frame("http", "localhost.harborline.test", 80).is_secure(true));
    }

    #[test]
    fn the_origin_leaves_out_a_default_port() {
        assert_eq!(
            frame("https", "harborline.test", 0).origin(),
            "https://harborline.test"
        );
        assert_eq!(
            frame("https", "harborline.test", 443).origin(),
            "https://harborline.test"
        );
        assert_eq!(
            frame("https", "harborline.test", 8443).origin(),
            "https://harborline.test:8443"
        );
        assert_eq!(
            frame("http", "localhost", 4173).origin(),
            "http://localhost:4173"
        );
        assert_eq!(frame("http", "::1", 4173).origin(), "http://[::1]:4173");
    }
}
