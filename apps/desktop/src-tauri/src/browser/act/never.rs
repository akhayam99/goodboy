use tauri::Url;

use super::carried::pressed_through;
use super::facts::{Control, Verb};
use super::words::{is_passkey_text, is_secret_text};
use crate::browser::page_read::origin_of;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Never {
    Secret,
    FileInput,
    LeavesOrigin,
    Passkey,
    Disabled,
    Covered,
}

pub(crate) struct NeverParams<'a> {
    pub(crate) control: &'a Control,
    pub(crate) verb: Verb,
    pub(crate) origin: &'a str,
    pub(crate) is_passkey_busy: bool,
}

pub(crate) fn origin_of_text(text: &str) -> Option<String> {
    Url::parse(text).ok().and_then(|url| origin_of(&url))
}

fn is_field(control: &Control) -> bool {
    matches!(
        control.tag.as_str(),
        "input" | "textarea" | "select" | "label"
    ) || control.is_editable
        || control.is_forwarded
}

pub(crate) fn is_secret_field(control: &Control) -> bool {
    if !is_field(control) {
        return false;
    }
    control.is_secret
        || control.kind == "password"
        || ["cc-", "one-time-code", "password"]
            .iter()
            .any(|word| control.autocomplete.contains(word))
        || is_secret_text(&control.field_name)
        || is_secret_text(&control.name)
}

pub(crate) fn is_file_input(control: &Control) -> bool {
    (matches!(control.tag.as_str(), "input" | "label") || control.is_forwarded)
        && control.kind == "file"
}

fn is_passkey_control(control: &Control) -> bool {
    is_passkey_text(&control.name) || control.autocomplete.contains("webauthn")
}

fn leaves_origin_by_link(control: &Control, origin: &str) -> bool {
    if control.href.is_empty() {
        return false;
    }
    if control.has_download || matches!(control.target.as_str(), "_blank" | "blank") {
        return true;
    }
    origin_of_text(&control.href).as_deref() != Some(origin)
}

fn leaves_origin_by_form(control: &Control, verb: Verb, origin: &str) -> bool {
    let Some(form) = &control.form else {
        return false;
    };
    let sends =
        control.is_submit || verb == Verb::Attach || (verb == Verb::Enter && control.is_editable);
    sends
        && (is_other_window(&form.target)
            || origin_of_text(&form.action).as_deref() != Some(origin))
}

fn is_other_window(target: &str) -> bool {
    !matches!(target, "" | "_self")
}

pub(crate) fn never(
    NeverParams {
        control,
        verb,
        origin,
        is_passkey_busy,
    }: NeverParams<'_>,
) -> Option<Never> {
    if verb == Verb::Scroll {
        return None;
    }
    std::iter::once(control)
        .chain(pressed_through(control, verb))
        .find_map(|pressed| {
            never_one(NeverParams {
                control: pressed,
                verb,
                origin,
                is_passkey_busy,
            })
        })
}

fn never_one(
    NeverParams {
        control,
        verb,
        origin,
        is_passkey_busy,
    }: NeverParams<'_>,
) -> Option<Never> {
    if is_secret_field(control) {
        return Some(Never::Secret);
    }
    if verb != Verb::Attach && is_file_input(control) {
        return Some(Never::FileInput);
    }
    let follows = matches!(verb, Verb::Click | Verb::Enter);
    let sends = follows || verb == Verb::Attach;
    if (follows && leaves_origin_by_link(control, origin))
        || (sends && leaves_origin_by_form(control, verb, origin))
    {
        return Some(Never::LeavesOrigin);
    }
    if is_passkey_busy || is_passkey_control(control) {
        return Some(Never::Passkey);
    }
    if control.is_disabled {
        return Some(Never::Disabled);
    }
    if verb != Verb::Attach && control.is_covered {
        return Some(Never::Covered);
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::browser::act::facts::FormFacts;

    const ORIGIN: &str = "https://acme.test";

    fn button(name: &str) -> Control {
        Control {
            tag: "button".into(),
            name: name.into(),
            ..Control::default()
        }
    }

    fn field(kind: &str, name: &str) -> Control {
        Control {
            tag: "input".into(),
            kind: kind.into(),
            name: name.into(),
            is_editable: true,
            ..Control::default()
        }
    }

    fn link(href: &str) -> Control {
        Control {
            tag: "a".into(),
            name: "Open".into(),
            href: href.into(),
            href_raw: href.into(),
            ..Control::default()
        }
    }

    fn ruled(control: &Control, verb: Verb) -> Option<Never> {
        never(NeverParams {
            control,
            verb,
            origin: ORIGIN,
            is_passkey_busy: false,
        })
    }

    #[test]
    fn never_touches_a_password_card_code_or_one_time_field() {
        let mut fields = vec![
            field("password", "Anything"),
            field("text", "Card number"),
            field("text", "CVC"),
            field("text", "Security code"),
        ];
        let mut by_autocomplete = field("text", "Code");
        by_autocomplete.autocomplete = "one-time-code".into();
        fields.push(by_autocomplete);
        let mut by_card = field("text", "Number");
        by_card.autocomplete = "cc-number".into();
        fields.push(by_card);
        let mut by_name = field("text", "Number");
        by_name.field_name = "user_password".into();
        fields.push(by_name);
        for control in fields {
            for verb in [Verb::Click, Verb::Type, Verb::Choose, Verb::Enter] {
                assert_eq!(ruled(&control, verb), Some(Never::Secret), "{control:?}");
            }
        }
    }

    #[test]
    fn never_touches_the_field_a_label_stands_for() {
        let label = Control {
            tag: "label".into(),
            kind: "password".into(),
            name: "Show".into(),
            ..Control::default()
        };
        assert_eq!(ruled(&label, Verb::Click), Some(Never::Secret));
    }

    #[test]
    fn never_touches_a_label_of_a_file_input() {
        let label = Control {
            tag: "label".into(),
            kind: "file".into(),
            name: "Attach".into(),
            ..Control::default()
        };
        assert_eq!(ruled(&label, Verb::Click), Some(Never::FileInput));
    }

    #[test]
    fn never_reads_an_api_token_field() {
        assert_eq!(
            ruled(&field("text", "API token"), Verb::Type),
            Some(Never::Secret)
        );
    }

    #[test]
    fn lets_a_button_named_after_a_card_through_the_secret_rule() {
        assert_eq!(ruled(&button("Add card"), Verb::Click), None);
    }

    #[test]
    fn never_touches_a_file_input() {
        assert_eq!(
            ruled(&field("file", "Attachment"), Verb::Click),
            Some(Never::FileInput)
        );
    }

    #[test]
    fn never_follows_a_link_that_leaves_the_origin() {
        for href in [
            "https://northwind.test/a",
            "http://acme.test/a",
            "https://acme.test:8443/a",
            "https://sub.acme.test/a",
            "javascript:void(0)",
            "mailto:team@acme.test",
            "data:text/html,x",
        ] {
            for verb in [Verb::Click, Verb::Enter] {
                assert_eq!(
                    ruled(&link(href), verb),
                    Some(Never::LeavesOrigin),
                    "{href}"
                );
            }
        }
        assert_eq!(ruled(&link("https://acme.test/orders"), Verb::Click), None);
    }

    #[test]
    fn never_follows_a_link_that_opens_a_new_tab_or_downloads() {
        let mut blank = link("https://acme.test/a");
        blank.target = "_blank".into();
        let mut download = link("https://acme.test/a.pdf");
        download.has_download = true;
        assert_eq!(ruled(&blank, Verb::Click), Some(Never::LeavesOrigin));
        assert_eq!(ruled(&download, Verb::Click), Some(Never::LeavesOrigin));
    }

    #[test]
    fn never_submits_a_form_that_posts_to_another_origin() {
        let mut submit = button("Save");
        submit.is_submit = true;
        submit.form = Some(FormFacts {
            method: "post".into(),
            action: "https://northwind.test/collect".into(),
            has_submit: true,
            target: String::new(),
            fields: vec![],
            more: 0,
        });
        assert_eq!(ruled(&submit, Verb::Click), Some(Never::LeavesOrigin));
        let mut entry = field("text", "Customer");
        entry.form = submit.form.clone();
        assert_eq!(ruled(&entry, Verb::Enter), Some(Never::LeavesOrigin));
        assert_eq!(ruled(&entry, Verb::Type), None);
    }

    #[test]
    fn never_acts_while_a_passkey_request_is_open_or_on_a_passkey_control() {
        let plain = button("Save");
        let busy = never(NeverParams {
            control: &plain,
            verb: Verb::Click,
            origin: ORIGIN,
            is_passkey_busy: true,
        });
        assert_eq!(busy, Some(Never::Passkey));
        assert_eq!(
            ruled(&button("Sign in with a passkey"), Verb::Click),
            Some(Never::Passkey)
        );
    }

    #[test]
    fn never_acts_on_a_disabled_or_covered_element() {
        let mut disabled = button("Save");
        disabled.is_disabled = true;
        let mut covered = button("Save");
        covered.is_covered = true;
        assert_eq!(ruled(&disabled, Verb::Click), Some(Never::Disabled));
        assert_eq!(ruled(&covered, Verb::Click), Some(Never::Covered));
    }

    #[test]
    fn lets_a_scroll_through_whatever_it_aims_at() {
        let mut secret = field("password", "Password");
        secret.is_covered = true;
        assert_eq!(ruled(&secret, Verb::Scroll), None);
    }

    #[test]
    fn never_touches_what_a_control_inside_a_label_stands_for() {
        let secret = Control {
            tag: "span".into(),
            kind: "password".into(),
            is_forwarded: true,
            name: "Show".into(),
            ..Control::default()
        };
        let file = Control {
            kind: "file".into(),
            ..secret.clone()
        };
        assert_eq!(ruled(&secret, Verb::Click), Some(Never::Secret));
        assert_eq!(ruled(&file, Verb::Click), Some(Never::FileInput));
    }

    #[test]
    fn never_submits_a_form_that_targets_another_window() {
        for target in ["_blank", "_top", "_parent", "panel"] {
            let mut submit = button("Save");
            submit.is_submit = true;
            submit.form = Some(FormFacts {
                method: "post".into(),
                action: "https://acme.test/x".into(),
                has_submit: true,
                target: target.into(),
                fields: vec![],
                more: 0,
            });
            let mut entry = field("text", "Customer");
            entry.form = submit.form.clone();
            assert_eq!(
                ruled(&submit, Verb::Click),
                Some(Never::LeavesOrigin),
                "{target}"
            );
            assert_eq!(
                ruled(&entry, Verb::Enter),
                Some(Never::LeavesOrigin),
                "{target}"
            );
        }
        let mut own = button("Save");
        own.is_submit = true;
        own.form = Some(FormFacts {
            method: "post".into(),
            action: "https://acme.test/x".into(),
            has_submit: true,
            target: "_self".into(),
            fields: vec![],
            more: 0,
        });
        assert_eq!(ruled(&own, Verb::Click), None);
    }
}
