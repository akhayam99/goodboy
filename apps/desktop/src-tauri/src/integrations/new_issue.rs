use serde::de::IgnoredAny;
use serde::{Deserialize, Serialize};

use crate::integration_credentials;

pub(crate) mod error;
pub(crate) mod flight;

#[cfg(test)]
pub(crate) mod testing;

pub(crate) use error::NewIssueError;

pub(crate) const NEWEST: usize = 50;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IssueDraft {
    pub container: String,
    #[serde(default)]
    pub type_id: Option<String>,
    pub title: String,
    pub body: String,
    #[serde(default)]
    pub assignee_id: Option<String>,
    pub request_id: String,
    pub source: String,
    #[serde(default)]
    pub known_urls: Vec<String>,
}

impl IssueDraft {
    pub(crate) fn assignee(&self) -> Option<&str> {
        self.assignee_id
            .as_deref()
            .map(str::trim)
            .filter(|id| !id.is_empty())
    }

    pub(crate) fn lost_its_person(&self, assignees: Option<&[IgnoredAny]>) -> bool {
        self.assignee().is_some() && assignees.is_some_and(<[IgnoredAny]>::is_empty)
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatedIssue {
    pub key: String,
    pub url: String,
    #[serde(default)]
    pub is_person_lost: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IssueContainer {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub is_public: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IssuePlaces {
    pub places: Vec<IssueContainer>,
    pub is_cut: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct IssuePerson {
    pub id: String,
    pub name: String,
}

pub(crate) fn is_public(visibility: Option<&str>) -> Option<bool> {
    visibility.map(|word| word.eq_ignore_ascii_case("public"))
}

fn plain(text: &str) -> String {
    text.replace("&amp;", "&").replace('\\', "")
}

pub(crate) fn mentions(text: &str, link: &str) -> bool {
    let link = plain(link.trim());
    if link.is_empty() {
        return false;
    }
    let text = plain(text);
    let mut found = text.match_indices(link.as_str());
    found.any(|(at, hit)| {
        !text[at + hit.len()..]
            .chars()
            .next()
            .is_some_and(|next| next.is_ascii_alphanumeric())
    })
}

pub(crate) fn short_key(container: &str, number: i64) -> String {
    let name = container.rsplit('/').next().unwrap_or(container);
    format!("{name}#{number}")
}

fn text_of(config: Option<&str>, key: &str) -> Option<String> {
    let parsed: serde_json::Value = serde_json::from_str(config?).ok()?;
    let held = parsed.get(key)?.as_str()?.trim();
    (!held.is_empty()).then(|| held.to_string())
}

pub(crate) fn bound_text(
    provider: &str,
    workspace_id: &str,
    project_id: Option<&str>,
    key: &str,
) -> Result<String, NewIssueError> {
    let config = integration_credentials::config_for_binding(provider, workspace_id, project_id)
        .map_err(|error| NewIssueError::BadKey(error.to_string()))?;
    text_of(config.as_deref(), key)
        .ok_or_else(|| NewIssueError::BadKey(format!("{provider} is not connected here")))
}

#[tauri::command]
pub async fn issues_made_from(source: String) -> Vec<CreatedIssue> {
    flight::made_from(&source)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::util::wire_shape::assert_wire_roundtrip;
    use serde_json::json;

    const LINK: &str =
        "https://harborline.example/archives/C01/p1700000000000100?thread_ts=1.1&cid=C01";

    #[test]
    fn a_link_is_found_whole_and_in_the_form_a_host_rewrites_it() {
        assert!(mentions(&format!("Text\n\n{LINK}\n\n*Written*"), LINK));
        assert!(mentions(
            &LINK.replace('&', "&amp;").replace('_', "\\_"),
            LINK
        ));
        assert!(!mentions(&format!("{LINK}2"), LINK));
        let mail = "message:%3Cplan_7@northwind.example%3E";
        assert!(mentions(
            &format!("Text\n\n{}\n\n*Written*", mail.replace('_', "\\_")),
            mail
        ));
        assert!(!mentions("Text", LINK));
        assert!(!mentions("Text", " "));
    }

    #[test]
    fn a_connection_gives_its_address_or_says_it_has_none() {
        let config = r#"{"siteUrl":" https://harborline.example ","email":""}"#;
        assert_eq!(
            text_of(Some(config), "siteUrl").as_deref(),
            Some("https://harborline.example")
        );
        assert_eq!(text_of(Some(config), "email"), None);
        assert_eq!(text_of(Some("odd"), "email"), None);
        assert_eq!(text_of(None, "email"), None);
    }

    #[test]
    fn wire_shapes_of_a_new_issue() {
        assert_wire_roundtrip::<CreatedIssue>(json!({
            "key": "LED-231",
            "url": "link/LED-231",
            "isPersonLost": true,
        }));
        assert_wire_roundtrip::<IssuePlaces>(json!({
            "places": [
                { "id": "t1", "name": "ledger-core", "isPublic": true },
                { "id": "t2", "name": "payments-api", "isPublic": null },
            ],
            "isCut": true,
        }));
        assert_wire_roundtrip::<IssuePerson>(json!({ "id": "u1", "name": "Luca Prim" }));
    }

    #[test]
    fn a_draft_reads_the_words_the_window_sends() {
        let draft: IssueDraft = serde_json::from_value(json!({
            "container": "t1",
            "typeId": null,
            "title": "Refund limit",
            "body": "Text",
            "assigneeId": " ",
            "requestId": "r1",
            "source": LINK,
            "knownUrls": ["link/LED-1"],
        }))
        .expect("reads");
        assert_eq!(draft.assignee(), None);
        assert_eq!(draft.known_urls, vec!["link/LED-1"]);
    }
}
