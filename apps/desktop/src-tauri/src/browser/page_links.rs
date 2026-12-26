use std::sync::mpsc;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{Runtime, Webview};

use super::guard::{self, AppOrigins};
use super::reason::{self, PAGE_TEXT_UNAVAILABLE};
use crate::util::MessageError;

const LINKS_SCRIPT: &str = include_str!("page_links.js");
const READ_TIMEOUT: Duration = Duration::from_secs(3);
const MAX_LINKS: usize = 200;
const MAX_TITLE_CHARS: usize = 300;

#[derive(Clone, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PageLink {
    pub(crate) title: String,
    pub(crate) url: String,
    pub(crate) is_heading: bool,
    pub(crate) is_in_view: bool,
}

#[derive(Debug, Deserialize)]
struct LinksRead {
    url: String,
    links: Vec<PageLink>,
}

fn read_of(raw: &str) -> Option<LinksRead> {
    match serde_json::from_str(raw.trim()).ok()? {
        serde_json::Value::String(inner) => serde_json::from_str(&inner).ok(),
        object @ serde_json::Value::Object(_) => serde_json::from_value(object).ok(),
        _ => None,
    }
}

fn without_fragment(address: &str) -> &str {
    address.split('#').next().unwrap_or(address)
}

fn kept_links(read: LinksRead, origins: &AppOrigins) -> Vec<PageLink> {
    let here = without_fragment(&read.url).to_string();
    let mut kept: Vec<PageLink> = Vec::new();
    for link in read.links {
        let is_web =
            guard::parse_address(&link.url).is_some_and(|url| guard::is_web_address(&url, origins));
        if !is_web || without_fragment(&link.url) == here {
            continue;
        }
        let title: String = link.title.chars().take(MAX_TITLE_CHARS).collect();
        let link = PageLink { title, ..link };
        if let Some(known) = kept.iter_mut().find(|known| known.url == link.url) {
            if link.is_heading && !known.is_heading {
                *known = link;
            }
            continue;
        }
        if kept.len() < MAX_LINKS {
            kept.push(link);
        }
    }
    kept
}

pub(crate) fn read_links<R: Runtime>(
    webview: &Webview<R>,
    origins: &AppOrigins,
) -> Result<Vec<PageLink>, MessageError> {
    let (sender, receiver) = mpsc::channel();
    webview
        .eval_with_callback(LINKS_SCRIPT, move |raw| {
            let _ = sender.send(raw);
        })
        .map_err(|error| MessageError::Failed(error.to_string()))?;
    receiver
        .recv_timeout(READ_TIMEOUT)
        .ok()
        .and_then(|raw| read_of(&raw))
        .map(|read| kept_links(read, origins))
        .ok_or_else(|| reason::failed(PAGE_TEXT_UNAVAILABLE))
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::util::wire_shape::assert_wire_value;

    fn link(title: &str, url: &str, is_heading: bool) -> serde_json::Value {
        json!({ "title": title, "url": url, "isHeading": is_heading, "isInView": true })
    }

    fn kept(links: Vec<serde_json::Value>) -> Vec<PageLink> {
        let raw = json!({ "url": "https://acme.test/list#top", "links": links }).to_string();
        let read = read_of(&raw).expect("the answer parses");
        kept_links(read, &AppOrigins::with_dev_origin(None))
    }

    #[test]
    fn wire_shape_page_link() {
        assert_wire_value(
            &PageLink {
                title: "Retry guide".into(),
                url: "https://acme.test/retry".into(),
                is_heading: true,
                is_in_view: false,
            },
            json!({
                "title": "Retry guide",
                "url": "https://acme.test/retry",
                "isHeading": true,
                "isInView": false,
            }),
        );
    }

    #[test]
    fn reads_an_answer_the_engine_quoted_once_more() {
        let raw = json!({ "url": "https://acme.test/", "links": [] }).to_string();
        let quoted = serde_json::to_string(&raw).expect("a string");
        assert!(read_of(&quoted).is_some());
        assert!(read_of("\"\"").is_none());
        assert!(read_of("null").is_none());
    }

    #[test]
    fn keeps_one_row_per_address_and_prefers_its_heading() {
        let links = kept(vec![
            link("28:38", "https://acme.test/one", false),
            link("The first guide", "https://acme.test/one", true),
            link("The second guide", "https://acme.test/two", true),
        ]);
        let titles: Vec<&str> = links.iter().map(|link| link.title.as_str()).collect();
        assert_eq!(titles, ["The first guide", "The second guide"]);
    }

    #[test]
    fn drops_what_is_not_another_web_page() {
        let links = kept(vec![
            link("Run", "javascript:alert(1)", true),
            link("Mail", "mailto:robin@acme.test", true),
            link("File", "file:///etc/hosts", true),
            link("App", "tauri://localhost/index.html", true),
            link("Top", "https://acme.test/list#comments", true),
            link("Next", "https://acme.test/next", true),
        ]);
        let titles: Vec<&str> = links.iter().map(|link| link.title.as_str()).collect();
        assert_eq!(titles, ["Next"]);
    }

    #[test]
    fn cuts_a_long_title_and_a_long_list() {
        let long = "a".repeat(MAX_TITLE_CHARS + 50);
        let many = (0..MAX_LINKS + 5)
            .map(|index| link(&long, &format!("https://acme.test/{index}"), true))
            .collect();
        let links = kept(many);
        assert_eq!(links.len(), MAX_LINKS);
        assert_eq!(links[0].title.chars().count(), MAX_TITLE_CHARS);
    }
}
