use tauri::Url;

use super::carried::pressed_through;
use super::cover_words::{
    is_heavy_label, is_heavy_name, is_who_sees, says_removal, says_who_sees, sets_who_sees,
};
use super::facts::{Control, Verb};
use super::press_words::{cancels, closes};
use super::rule::{
    is_button, is_lang_without_words, is_odd_href, is_search, is_text_field, is_tick,
};

pub(crate) struct CoverParams<'a> {
    pub(crate) control: &'a Control,
    pub(crate) verb: Verb,
    pub(crate) option: Option<&'a str>,
    pub(crate) lang: &'a str,
}

fn is_said(control: &Control, is_known: impl Fn(&str) -> bool) -> bool {
    is_known(&control.name) || is_known(&control.visible)
}

fn leads_to_heavy(address: &str) -> bool {
    let Ok(url) = Url::parse(address) else {
        return false;
    };
    let has_heavy_query = url
        .query_pairs()
        .any(|(key, value)| is_heavy_label(&key) || is_heavy_label(&value));
    has_heavy_query
        || url.path().split('/').any(is_heavy_label)
        || url
            .fragment()
            .unwrap_or_default()
            .split(['/', '?', '&', '='])
            .any(is_heavy_label)
}

fn is_plain_link(control: &Control) -> bool {
    !control.href.is_empty() && !control.has_method && !control.is_submit && !is_odd_href(control)
}

fn is_picked(control: &Control) -> bool {
    is_tick(control)
        || matches!(
            control.role.as_str(),
            "option" | "menuitem" | "menuitemradio" | "menuitemcheckbox"
        )
}

fn is_yes_to_a_removal(control: &Control) -> bool {
    let around = &control.surround;
    around.is_in_dialog
        && !around.has_field
        && says_removal(&around.says)
        && !is_said(control, |text| cancels(text) || closes(text))
}

fn press_asks(control: &Control, lang: &str) -> bool {
    if is_plain_link(control) {
        return is_said(control, is_heavy_label) || leads_to_heavy(&control.href);
    }
    if is_text_field(control) {
        return false;
    }
    let is_sending_heavy = control.is_submit
        && control
            .form
            .as_ref()
            .is_some_and(|form| leads_to_heavy(&form.action));
    let is_unread = is_lang_without_words(lang) && (is_button(control) || control.is_submit);
    is_sending_heavy
        || is_unread
        || is_said(control, is_heavy_name)
        || is_said(control, is_who_sees)
        || (is_picked(control) && is_said(control, says_who_sees))
        || is_yes_to_a_removal(control)
}

fn enter_asks(control: &Control, lang: &str) -> bool {
    if !control.is_editable {
        return press_asks(control, lang);
    }
    let buttons = &control.surround.buttons;
    if buttons.iter().any(|name| is_heavy_name(name)) {
        return true;
    }
    match &control.form {
        Some(form) => leads_to_heavy(&form.action),
        None => control.is_multiline && !is_search(control),
    }
}

fn choose_asks(control: &Control, option: Option<&str>) -> bool {
    sets_who_sees(&control.name)
        || option.is_some_and(|option| is_heavy_name(option) || says_who_sees(option))
}

pub(crate) fn asks_under_cover(
    CoverParams {
        control,
        verb,
        option,
        lang,
    }: CoverParams<'_>,
) -> bool {
    let own = match verb {
        Verb::Scroll | Verb::Type | Verb::Attach => false,
        Verb::Click => press_asks(control, lang),
        Verb::Choose => choose_asks(control, option),
        Verb::Enter => enter_asks(control, lang),
    };
    own || pressed_through(control, verb)
        .iter()
        .any(|carrier| press_asks(carrier, lang))
}

#[cfg(test)]
#[path = "tests/cover.rs"]
mod tests;
