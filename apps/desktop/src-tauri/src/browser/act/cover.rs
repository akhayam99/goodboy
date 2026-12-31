use serde::Deserialize;
use tauri::Url;

use super::facts::{Control, Verb};
use super::press_words::{reaches_further, save_kind_of, SaveKind};
use super::words::is_risky_path;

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
    #[serde(default)]
    pub(crate) said_at: i64,
}

pub(crate) struct CoverParams<'a> {
    pub(crate) cover: Option<&'a Cover>,
    pub(crate) control: &'a Control,
    pub(crate) verb: Verb,
    pub(crate) url: &'a str,
    pub(crate) has_unasked_change: bool,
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
    let is_bare = path.is_empty() && named.query().is_none() && named.fragment().is_none();
    if is_bare || named.query() != here.query() || named.fragment() != here.fragment() {
        return false;
    }
    path_of(here) == path || path_of(here) == format!("{path}/edit")
}

fn is_plain_button(control: &Control) -> bool {
    !control.is_editable && control.href.is_empty() && control.carriers.is_empty()
}

fn does_more_than_save(control: &Control) -> bool {
    let is_wide = control.form.as_ref().is_some_and(|form| {
        Url::parse(&form.action).is_ok_and(|action| {
            let target = format!("{} {}", action.path(), action.query().unwrap_or_default());
            reaches_further(&target) || is_risky_path(&target)
        })
    });
    control.has_picks || control.has_method || is_wide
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
        has_unasked_change,
    }: CoverParams<'_>,
) -> bool {
    let Some(cover) = cover else {
        return false;
    };
    if has_unasked_change || !matches!(verb, Verb::Click | Verb::Enter) || !is_plain_button(control)
    {
        return false;
    }
    if does_more_than_save(control) {
        return false;
    }
    save_of(control) == Some(cover.kind) && is_open_on(Some(cover), url)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::browser::act::facts::FormFacts;

    const PAGE: &str = "https://acme.test/ledger-core/pull/42";

    fn cover() -> Cover {
        Cover {
            message: "m1".into(),
            kind: SaveKind::Save,
            pages: vec![PAGE.into()],
            files: vec![],
            is_again: false,
            said_at: 5,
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
            has_unasked_change: false,
        })
    }

    #[test]
    fn covers_the_plain_save_on_the_page_the_person_named() {
        for url in [
            PAGE,
            "https://acme.test/ledger-core/pull/42/",
            "https://acme.test/ledger-core/pull/42/edit",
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
            "https://acme.test/ledger-core/pull/42?doc=2",
            "https://acme.test/ledger-core/pull/42#/doc/2",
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
                has_unasked_change: false,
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
        assert!(covers_on(
            "https://acme.test/#/doc/1",
            "https://acme.test/#/doc/1"
        ));
        assert!(!covers_on(
            "https://acme.test/#/doc/1",
            "https://acme.test/#/doc/2"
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

    fn in_form(action: &str) -> Control {
        Control {
            form: Some(FormFacts {
                method: "post".into(),
                action: action.into(),
                has_submit: true,
                ..FormFacts::default()
            }),
            ..button("Save")
        }
    }

    #[test]
    fn covers_no_save_that_carries_a_pick_or_goes_to_people_and_money() {
        assert!(covered(&in_form(PAGE), PAGE));
        for action in [
            "https://acme.test/doc/1/permissions",
            "https://acme.test/doc/1/members",
            "https://acme.test/billing/plan",
            "https://acme.test/doc/1?do=delete",
        ] {
            assert!(!covered(&in_form(action), PAGE), "{action}");
        }
        let picked = Control {
            has_picks: true,
            ..button("Save")
        };
        let hooked = Control {
            has_method: true,
            ..button("Save")
        };
        assert!(!covered(&picked, PAGE));
        assert!(!covered(&hooked, PAGE));
    }

    #[test]
    fn a_reply_a_send_and_a_publish_never_stand_for_each_other() {
        let covers_with = |kind: SaveKind, name: &str| {
            covers(CoverParams {
                cover: Some(&Cover { kind, ..cover() }),
                control: &button(name),
                verb: Verb::Click,
                url: PAGE,
                has_unasked_change: false,
            })
        };
        assert!(covers_with(SaveKind::Reply, "Comment"));
        assert!(covers_with(SaveKind::Send, "Send"));
        assert!(covers_with(SaveKind::Publish, "Publish"));
        assert!(!covers_with(SaveKind::Reply, "Publish"));
        assert!(!covers_with(SaveKind::Reply, "Send"));
        assert!(!covers_with(SaveKind::Send, "Publish"));
        assert!(!covers_with(SaveKind::Save, "Publish"));
    }

    #[test]
    fn covers_nothing_once_text_was_lost_nor_a_field_nor_a_link_nor_a_wrapped_button() {
        let lost = covers(CoverParams {
            cover: Some(&cover()),
            control: &button("Save"),
            verb: Verb::Click,
            url: PAGE,
            has_unasked_change: true,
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
                has_unasked_change: false,
            }));
        }
    }
}
