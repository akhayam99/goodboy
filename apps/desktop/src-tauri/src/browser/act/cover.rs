use tauri::Url;

use super::carried::pressed_through;
use super::consent_words::{explains, has_no_way_back, is_bare_yes, only_asks};
use super::cover_words::{
    is_heavy_label, is_heavy_link, is_heavy_name, is_message_box, is_who_sees, says_removal,
    says_the_closed_list, says_who_sees, sets_who_sees,
};
use super::facts::{Control, Surround, Verb};
use super::press_words::{cancels, closes, has_unread_letters};
use super::rule::{
    is_button, is_lang_without_words, is_odd_href, is_search, is_text_field, is_tick, is_unread,
};
use super::text::is_blank;

pub(crate) struct CoverParams<'a> {
    pub(crate) control: &'a Control,
    pub(crate) verb: Verb,
    pub(crate) lang: &'a str,
}

fn is_said(control: &Control, is_known: impl Fn(&str) -> bool) -> bool {
    [&control.name, &control.visible]
        .into_iter()
        .chain(&control.pressed)
        .any(|text| is_known(text))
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

fn is_read_whole(around: &Surround) -> bool {
    !around.is_partly_read
        && !around.langs.iter().any(|lang| is_lang_without_words(lang))
        && !has_unread_letters(&around.says)
}

fn yes_asks(around: &Surround) -> bool {
    !around.is_in_dialog
        || !is_read_whole(around)
        || !explains(&around.says)
        || has_no_way_back(&around.says)
        || says_the_closed_list(&around.says)
}

fn is_nameless(control: &Control) -> bool {
    !is_said(control, |text| !is_blank(text))
}

fn is_a_blind_yes(control: &Control) -> bool {
    let around = &control.surround;
    let is_nameless_answer = is_nameless(control) && around.is_in_dialog && only_asks(&around.says);
    is_nameless_answer || (is_said(control, is_bare_yes) && yes_asks(around))
}

fn is_part_of_a_removal(control: &Control) -> bool {
    let around = &control.surround;
    let is_way_out = is_said(control, |text| cancels(text) || closes(text));
    let is_heavy =
        says_removal(&around.says) || has_no_way_back(&around.says) || !is_read_whole(around);
    around.is_in_dialog && !around.has_field && !is_way_out && is_heavy
}

fn press_asks(control: &Control, lang: &str) -> bool {
    let is_unread = is_unread(control, lang);
    if is_plain_link(control) && !(is_unread && is_button(control)) {
        return is_said(control, |text| is_heavy_link(text, control.has_hook))
            || leads_to_heavy(&control.href)
            || is_a_blind_yes(control);
    }
    if is_text_field(control) {
        return false;
    }
    let is_sending_heavy = control.is_submit
        && control
            .form
            .as_ref()
            .is_some_and(|form| leads_to_heavy(&form.action));
    is_sending_heavy
        || is_unread
        || is_said(control, is_heavy_name)
        || is_said(control, is_who_sees)
        || (is_picked(control) && is_said(control, says_who_sees))
        || is_a_blind_yes(control)
        || is_part_of_a_removal(control)
}

fn enter_asks(control: &Control, lang: &str) -> bool {
    if !control.is_editable {
        return press_asks(control, lang);
    }
    let buttons = &control.surround.buttons;
    let sends_the_unknown = is_said(control, is_message_box)
        || is_unread(control, lang)
        || buttons.iter().any(|name| has_unread_letters(name))
        || (buttons.iter().any(|name| is_bare_yes(name)) && yes_asks(&control.surround));
    let is_heavy = buttons.iter().any(|name| is_heavy_name(name));
    if is_heavy || (!is_search(control) && sends_the_unknown) {
        return true;
    }
    match &control.form {
        Some(form) => leads_to_heavy(&form.action),
        None => control.is_multiline && !is_search(control),
    }
}

fn choose_asks(control: &Control, lang: &str) -> bool {
    is_unread(control, lang)
        || has_unread_letters(&control.picks)
        || sets_who_sees(&control.name)
        || is_heavy_name(&control.picks)
        || says_who_sees(&control.picks)
}

pub(crate) fn asks_under_cover(
    CoverParams {
        control,
        verb,
        lang,
    }: CoverParams<'_>,
) -> bool {
    let own = match verb {
        Verb::Scroll | Verb::Type | Verb::Attach => false,
        Verb::Click => press_asks(control, lang),
        Verb::Choose => choose_asks(control, lang),
        Verb::Enter => enter_asks(control, lang),
    };
    own || pressed_through(control, verb)
        .iter()
        .any(|carrier| press_asks(carrier, lang))
}

#[cfg(test)]
#[path = "tests/cover.rs"]
mod tests;
