use tauri::Url;

use super::guard::{self, AppOrigins};
use super::reason::{
    self, HOST_UNKNOWN, NOT_WEB_ADDRESS, OTHER_SESSION, PAGE_MOVED, PAGE_TEXT_UNAVAILABLE,
    SITE_MOVED, TAB_GONE,
};
use super::registry::BrowserRegistry;
use crate::platform::web_text::PageText;
use crate::util::MessageError;

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Bound {
    Host(String),
    Origin(String),
}

pub(crate) fn origin_of(url: &Url) -> Option<String> {
    match url.scheme() {
        "http" | "https" => Some(url.origin().ascii_serialization()),
        _ => None,
    }
}

pub(crate) fn place_of(address: &str) -> String {
    guard::parse_address(address)
        .and_then(|url| origin_of(&url))
        .unwrap_or_default()
}

fn normal_host(host: &str) -> String {
    host.trim().trim_end_matches('.').to_ascii_lowercase()
}

impl Bound {
    fn names(&self, url: &Url) -> bool {
        match self {
            Bound::Host(host) => guard::host_of(url) == normal_host(host),
            Bound::Origin(origin) => origin_of(url).as_deref() == Some(origin.as_str()),
        }
    }

    fn names_address(&self, address: &str) -> bool {
        guard::parse_address(address).is_some_and(|url| self.names(&url))
    }

    fn refusal(&self) -> &'static str {
        match self {
            Bound::Host(_) => HOST_UNKNOWN,
            Bound::Origin(_) => SITE_MOVED,
        }
    }
}

pub(crate) struct PageTarget<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) bound: &'a Bound,
}

pub(crate) struct PageSource<L, T> {
    pub(crate) live_url: L,
    pub(crate) page_text: T,
}

pub(crate) struct ReadParams<'a, L, T> {
    pub(crate) registry: &'a BrowserRegistry,
    pub(crate) origins: &'a AppOrigins,
    pub(crate) target: PageTarget<'a>,
    pub(crate) source: PageSource<L, T>,
}

pub(crate) struct LiveCheck<'a> {
    pub(crate) owner_session: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) live: &'a Url,
    pub(crate) origins: &'a AppOrigins,
    pub(crate) bound: &'a Bound,
}

pub(crate) fn check_page_read(
    LiveCheck {
        owner_session,
        session_id,
        live,
        origins,
        bound,
    }: LiveCheck<'_>,
) -> Result<(), MessageError> {
    if owner_session != session_id {
        return Err(reason::refused(OTHER_SESSION));
    }
    if !guard::is_web_address(live, origins) {
        return Err(reason::refused(NOT_WEB_ADDRESS));
    }
    if !bound.names(live) {
        return Err(reason::refused(bound.refusal()));
    }
    Ok(())
}

pub(crate) fn check_capture(
    checked: u64,
    now: Option<u64>,
    bound: &Bound,
    page: &PageText,
) -> Result<(), MessageError> {
    check_navigation(checked, now)?;
    if !bound.names_address(&page.url) {
        return Err(reason::refused(bound.refusal()));
    }
    Ok(())
}

pub(crate) fn check_navigation(checked: u64, now: Option<u64>) -> Result<(), MessageError> {
    if now != Some(checked) {
        return Err(reason::refused(PAGE_MOVED));
    }
    Ok(())
}

pub(crate) fn read_page_checked<L, T>(
    ReadParams {
        registry,
        origins,
        target,
        source,
    }: ReadParams<'_, L, T>,
) -> Result<PageText, MessageError>
where
    L: FnOnce() -> Option<Url>,
    T: FnOnce() -> Result<PageText, MessageError>,
{
    let owner_session = registry
        .facts(target.tab_id)
        .map(|facts| facts.session_id)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    let navigation = registry
        .navigation_of(target.tab_id)
        .ok_or_else(|| reason::failed(TAB_GONE))?;
    let live = (source.live_url)().ok_or_else(|| reason::failed(PAGE_TEXT_UNAVAILABLE))?;
    check_page_read(LiveCheck {
        owner_session: &owner_session,
        session_id: target.session_id,
        live: &live,
        origins,
        bound: target.bound,
    })?;
    let page = (source.page_text)()?;
    check_capture(
        navigation,
        registry.navigation_of(target.tab_id),
        target.bound,
        &page,
    )?;
    Ok(page)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::browser::registry::NewTab;
    use crate::util::MessageError;
    use tauri::{LogicalPosition, LogicalSize, Rect};

    fn host(name: &str) -> Bound {
        Bound::Host(name.to_string())
    }

    fn origin(name: &str) -> Bound {
        Bound::Origin(name.to_string())
    }

    fn live_check(owner: &str, session: &str, bound: &Bound, address: &str) -> Result<(), String> {
        let live = guard::parse_address(address).expect("an address");
        check_page_read(LiveCheck {
            owner_session: owner,
            session_id: session,
            live: &live,
            origins: &AppOrigins::with_dev_origin(None),
            bound,
        })
        .map_err(|error| error.to_string())
    }

    #[test]
    fn reads_a_page_whose_host_the_press_named() {
        let bound = host("acme.test");

        assert!(live_check(
            "harborline",
            "harborline",
            &bound,
            "https://Acme.test/checkout"
        )
        .is_ok());
        assert!(live_check(
            "harborline",
            "harborline",
            &bound,
            "https://acme.test./checkout"
        )
        .is_ok());
    }

    #[test]
    fn refuses_a_page_that_moved_to_another_host_after_the_press() {
        let bound = host("acme.test");

        assert_eq!(
            live_check(
                "harborline",
                "harborline",
                &bound,
                "https://northwind.test/"
            ),
            Err(HOST_UNKNOWN.to_string())
        );
        assert_eq!(
            live_check(
                "harborline",
                "harborline",
                &bound,
                "https://acme.test.northwind.test/"
            ),
            Err(HOST_UNKNOWN.to_string())
        );
    }

    #[test]
    fn refuses_a_tab_that_belongs_to_another_session() {
        assert_eq!(
            live_check(
                "cascadia",
                "harborline",
                &host("acme.test"),
                "https://acme.test/"
            ),
            Err(OTHER_SESSION.to_string())
        );
    }

    #[test]
    fn refuses_a_page_that_is_not_a_web_address() {
        for address in ["about:blank", "file:///work/harborline/plan.html"] {
            assert_eq!(
                live_check("harborline", "harborline", &host(""), address),
                Err(NOT_WEB_ADDRESS.to_string()),
                "{address}"
            );
        }
    }

    #[test]
    fn an_origin_bound_names_scheme_host_and_port() {
        let bound = origin("https://acme.test");

        assert!(live_check(
            "harborline",
            "harborline",
            &bound,
            "https://acme.test/a?b=1"
        )
        .is_ok());
        for address in [
            "http://acme.test/",
            "https://acme.test:8443/",
            "https://shop.acme.test/",
            "https://northwind.test/",
            "https://acme.test.northwind.test/",
        ] {
            assert_eq!(
                live_check("harborline", "harborline", &bound, address),
                Err(SITE_MOVED.to_string()),
                "{address}"
            );
        }
    }

    #[test]
    fn an_origin_with_a_port_is_not_the_same_origin_without_it() {
        let bound = origin("http://localhost:5173");

        assert!(live_check("harborline", "harborline", &bound, "http://localhost:5173/").is_ok());
        for address in [
            "http://localhost:5174/",
            "http://localhost/",
            "https://localhost:5173/",
        ] {
            assert_eq!(
                live_check("harborline", "harborline", &bound, address),
                Err(SITE_MOVED.to_string()),
                "{address}"
            );
        }
    }

    #[test]
    fn names_an_origin_for_a_web_address_only() {
        let parse = |address: &str| guard::parse_address(address).expect("an address");

        assert_eq!(
            origin_of(&parse("https://Acme.test:443/a")).as_deref(),
            Some("https://acme.test")
        );
        assert_eq!(
            origin_of(&parse("http://localhost:5173/a")).as_deref(),
            Some("http://localhost:5173")
        );
        for address in [
            "about:blank",
            "file:///work/harborline/plan.html",
            "data:text/html,hi",
        ] {
            assert_eq!(origin_of(&parse(address)), None, "{address}");
        }
    }

    fn captured(url: &str) -> PageText {
        PageText {
            title: "Checkout".into(),
            url: url.into(),
            text: "Total".into(),
            is_cut: false,
            has_password: false,
        }
    }

    fn capture_check(
        checked: u64,
        now: Option<u64>,
        bound: &Bound,
        url: &str,
    ) -> Result<(), String> {
        check_capture(checked, now, bound, &captured(url)).map_err(|error| error.to_string())
    }

    #[test]
    fn keeps_a_capture_from_the_navigation_it_checked() {
        assert!(
            capture_check(4, Some(4), &host("acme.test"), "https://acme.test/checkout").is_ok()
        );
    }

    #[test]
    fn refuses_a_capture_when_the_tab_navigated_after_the_check() {
        let bound = host("acme.test");

        assert_eq!(
            capture_check(4, Some(5), &bound, "https://acme.test/checkout"),
            Err(PAGE_MOVED.to_string())
        );
        assert_eq!(
            capture_check(4, None, &bound, "https://acme.test/checkout"),
            Err(PAGE_MOVED.to_string())
        );
    }

    #[test]
    fn refuses_a_capture_whose_page_names_another_host() {
        for url in ["https://northwind.test/", "not an address", ""] {
            assert_eq!(
                capture_check(4, Some(4), &host("acme.test"), url),
                Err(HOST_UNKNOWN.to_string()),
                "{url}"
            );
        }
    }

    #[test]
    fn refuses_a_capture_whose_page_names_another_origin() {
        for url in [
            "https://acme.test:8443/",
            "http://acme.test/",
            "https://northwind.test/",
            "",
        ] {
            assert_eq!(
                capture_check(4, Some(4), &origin("https://acme.test"), url),
                Err(SITE_MOVED.to_string()),
                "{url}"
            );
        }
    }

    fn registry_with(url: &str) -> BrowserRegistry {
        let registry = BrowserRegistry::default();
        registry.insert(NewTab {
            id: "t1",
            session_id: "harborline",
            window_label: "main",
            profile: crate::browser::profile::ProfileId::of_workspace("harborline")
                .expect("workspace id is valid"),
            url,
            rect: Rect {
                position: LogicalPosition::new(0.0, 0.0).into(),
                size: LogicalSize::new(10.0, 10.0).into(),
            },
            is_shown: true,
            opener_id: None,
            now_ms: 1,
        });
        registry
    }

    fn read_with(
        registry: &BrowserRegistry,
        bound: &Bound,
        live: &'static str,
        text_url: &'static str,
        moves: bool,
    ) -> Result<PageText, MessageError> {
        read_page_checked(ReadParams {
            registry,
            origins: &AppOrigins::with_dev_origin(None),
            target: PageTarget {
                tab_id: "t1",
                session_id: "harborline",
                bound,
            },
            source: PageSource {
                live_url: || guard::parse_address(live),
                page_text: || {
                    if moves {
                        registry.mark_navigated("t1");
                    }
                    Ok(captured(text_url))
                },
            },
        })
    }

    #[test]
    fn reads_a_page_through_every_check() {
        let registry = registry_with("https://acme.test/");
        let bound = origin("https://acme.test");

        let page = read_with(
            &registry,
            &bound,
            "https://acme.test/cart",
            "https://acme.test/cart",
            false,
        )
        .expect("reads");

        assert_eq!(page.text, "Total");
    }

    #[test]
    fn drops_a_read_when_the_tab_navigated_during_it() {
        let registry = registry_with("https://acme.test/");
        let bound = origin("https://acme.test");

        let error = read_with(
            &registry,
            &bound,
            "https://acme.test/cart",
            "https://acme.test/cart",
            true,
        )
        .expect_err("refused");

        assert_eq!(error.to_string(), PAGE_MOVED);
    }

    #[test]
    fn drops_a_read_whose_page_answers_from_another_origin() {
        let registry = registry_with("https://acme.test/");
        let bound = origin("https://acme.test");

        let error = read_with(
            &registry,
            &bound,
            "https://acme.test/cart",
            "https://northwind.test/",
            false,
        )
        .expect_err("refused");

        assert_eq!(error.to_string(), SITE_MOVED);
    }

    #[test]
    fn refuses_a_read_of_a_tab_that_is_gone() {
        let registry = BrowserRegistry::default();

        let error = read_with(
            &registry,
            &origin("https://acme.test"),
            "https://acme.test/",
            "https://acme.test/",
            false,
        )
        .expect_err("gone");

        assert_eq!(error.to_string(), TAB_GONE);
    }

    #[test]
    fn checks_the_live_address_before_reading_and_the_page_after() {
        let source = include_str!("page_read.rs");
        let start = source
            .find("pub(crate) fn read_page_checked")
            .expect("the fn");
        let body = &source[start..start + source[start..].find("\n}\n").expect("end")];
        let checked = body.find("navigation_of(target.tab_id)").expect("read");
        let live = body.find("(source.live_url)()").expect("live");
        let allowed = body.find("check_page_read(").expect("live check");
        let read = body.find("(source.page_text)()").expect("capture");
        let bound = body.find("check_capture(").expect("bound");
        assert!(
            checked < live && live < allowed && allowed < read && read < bound,
            "{body}"
        );
    }

    #[test]
    fn a_page_load_moves_the_navigation_the_capture_is_bound_to() {
        let source = include_str!("load.rs");
        let started = source
            .find("if phase == LoadPhase::Started {")
            .expect("a started branch");
        let branch = &source[started..started + source[started..].find('}').expect("end")];
        assert!(
            branch.contains("registry.mark_navigated(tab_id)"),
            "{branch}"
        );
    }
}
