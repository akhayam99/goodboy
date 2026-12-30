use serde::Deserialize;
use tauri::Url;

use super::facts::{Control, Verb};
use super::press_words::{save_kind_of, SaveKind};

#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Cover {
    pub(crate) message: String,
    pub(crate) kind: SaveKind,
    pub(crate) pages: Vec<String>,
    #[serde(default)]
    pub(crate) files: Vec<String>,
    #[serde(default)]
    pub(crate) is_again: bool,
}

pub(crate) struct CoverParams<'a> {
    pub(crate) cover: Option<&'a Cover>,
    pub(crate) control: &'a Control,
    pub(crate) verb: Verb,
    pub(crate) url: &'a str,
    pub(crate) has_lost_text: bool,
}

pub(crate) fn save_of(control: &Control) -> Option<SaveKind> {
    let kind = save_kind_of(&control.name)?;
    let is_same = control.visible.trim().is_empty() || save_kind_of(&control.visible) == Some(kind);
    is_same.then_some(kind)
}

fn path_of(url: &Url) -> &str {
    url.path().trim_end_matches('/')
}

fn is_same_page(named: &str, here: &Url) -> bool {
    let Ok(named) = Url::parse(named) else {
        return false;
    };
    if named.origin() != here.origin() {
        return false;
    }
    let path = path_of(&named);
    let is_bare = path.is_empty() && named.query().is_none();
    if is_bare || (named.query().is_some() && named.query() != here.query()) {
        return false;
    }
    path_of(here) == path || path_of(here) == format!("{path}/edit")
}

fn is_plain_button(control: &Control) -> bool {
    !control.is_editable && control.href.is_empty() && control.carriers.is_empty()
}

pub(crate) fn is_open_on(cover: Option<&Cover>, url: &str) -> bool {
    let Ok(here) = Url::parse(url) else {
        return false;
    };
    cover.is_some_and(|cover| cover.pages.iter().any(|page| is_same_page(page, &here)))
}

pub(crate) fn covers(
    CoverParams {
        cover,
        control,
        verb,
        url,
        has_lost_text,
    }: CoverParams<'_>,
) -> bool {
    let Some(cover) = cover else {
        return false;
    };
    if has_lost_text || !matches!(verb, Verb::Click | Verb::Enter) || !is_plain_button(control) {
        return false;
    }
    save_of(control) == Some(cover.kind) && is_open_on(Some(cover), url)
}

#[cfg(test)]
mod tests {
    use super::*;

    const PAGE: &str = "https://acme.test/ledger-core/pull/42";

    fn cover() -> Cover {
        Cover {
            message: "m1".into(),
            kind: SaveKind::Save,
            pages: vec![PAGE.into()],
            files: vec![],
            is_again: false,
        }
    }

    fn button(name: &str) -> Control {
        Control {
            tag: "button".into(),
            name: name.into(),
            visible: name.into(),
            is_submit: true,
            ..Control::default()
        }
    }

    fn covered(control: &Control, url: &str) -> bool {
        covers(CoverParams {
            cover: Some(&cover()),
            control,
            verb: Verb::Click,
            url,
            has_lost_text: false,
        })
    }

    #[test]
    fn covers_the_plain_save_on_the_page_the_person_named() {
        for url in [
            PAGE,
            "https://acme.test/ledger-core/pull/42/",
            "https://acme.test/ledger-core/pull/42/edit",
            "https://acme.test/ledger-core/pull/42?tab=text#top",
        ] {
            assert!(covered(&button("Save changes"), url), "{url}");
        }
    }

    #[test]
    fn covers_no_other_page_of_the_site_and_no_other_site() {
        for url in [
            "https://acme.test/",
            "https://acme.test/ledger-core/pull/43",
            "https://acme.test/ledger-core/pull/42/merge",
            "https://acme.test/ledger-core/pull/420",
            "https://northwind.test/ledger-core/pull/42",
            "http://acme.test/ledger-core/pull/42",
            "https://acme.test:8443/ledger-core/pull/42",
        ] {
            assert!(!covered(&button("Save changes"), url), "{url}");
        }
    }

    #[test]
    fn a_bare_host_covers_nothing_and_a_named_query_must_match() {
        let covers_on = |named: &str, url: &str| {
            covers(CoverParams {
                cover: Some(&Cover {
                    pages: vec![named.into()],
                    ..cover()
                }),
                control: &button("Save"),
                verb: Verb::Click,
                url,
                has_lost_text: false,
            })
        };
        assert!(!covers_on("https://acme.test", "https://acme.test/"));
        assert!(!covers_on("https://acme.test/", "https://acme.test/"));
        assert!(covers_on(
            "https://acme.test/note?id=7",
            "https://acme.test/note?id=7"
        ));
        assert!(!covers_on(
            "https://acme.test/note?id=7",
            "https://acme.test/note?id=8"
        ));
    }

    #[test]
    fn covers_no_button_that_says_another_thing_to_the_eye_or_to_a_reader() {
        let mut hidden = button("Save");
        hidden.visible = "Delete account".into();
        let mut spoken = button("Delete account");
        spoken.visible = "Save".into();
        let mut sends = button("Save");
        sends.visible = "Send".into();
        for control in [hidden, spoken, sends, button("Merge"), button("Send")] {
            assert!(!covered(&control, PAGE), "{control:?}");
        }
    }

    #[test]
    fn covers_nothing_once_text_was_lost_nor_a_field_nor_a_link_nor_a_wrapped_button() {
        let lost = covers(CoverParams {
            cover: Some(&cover()),
            control: &button("Save"),
            verb: Verb::Click,
            url: PAGE,
            has_lost_text: true,
        });
        let mut field = button("Save");
        field.is_editable = true;
        let mut link = button("Save");
        link.href = PAGE.into();
        let mut wrapped = button("Save");
        wrapped.carriers = vec![button("Delete")];

        assert!(!lost);
        for control in [field, link, wrapped] {
            assert!(!covered(&control, PAGE), "{control:?}");
        }
        for verb in [Verb::Type, Verb::Choose, Verb::Scroll] {
            assert!(!covers(CoverParams {
                cover: Some(&cover()),
                control: &button("Save"),
                verb,
                url: PAGE,
                has_lost_text: false,
            }));
        }
    }
}
