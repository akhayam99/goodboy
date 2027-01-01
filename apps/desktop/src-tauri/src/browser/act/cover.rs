use super::carried::pressed_through;
use super::consent_words::{explains, has_no_way_back, is_consent, only_asks};
use super::cover_words::{
    is_heavy_label, is_heavy_link, is_heavy_name, is_message_box, is_who_sees, says_removal,
    says_the_closed_list, says_who_sees, sets_who_sees,
};
use super::facts::{Control, Surround, Verb};
use super::going_on::{leads_to, what_is_pressed, Hold, Scene};
use super::press_words::{cancels, closes, has_unread_letters};
use super::result_words::says_what_will_happen;
use super::rule::{
    is_button, is_lang_without_words, is_odd_href, is_search, is_text_field, is_tick, is_unread,
};
use super::text::is_blank;
use super::wire::AskCause;

pub(crate) struct CoverParams<'a> {
    pub(crate) control: &'a Control,
    pub(crate) verb: Verb,
    pub(crate) lang: &'a str,
    pub(crate) address: &'a str,
}

#[derive(Debug, Default, PartialEq, Eq)]
pub(crate) struct Covered {
    pub(crate) is_ask: bool,
    pub(crate) because: Option<AskCause>,
    pub(crate) is_page_read: bool,
}

fn is_said(control: &Control, is_known: impl Fn(&str) -> bool) -> bool {
    [&control.name, &control.visible]
        .into_iter()
        .chain(&control.pressed)
        .any(|text| is_known(text))
}

fn leads_to_heavy(address: &str) -> bool {
    leads_to(address, is_heavy_label)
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
        || says_what_will_happen(&around.says)
}

fn is_nameless(control: &Control) -> bool {
    !is_said(control, |text| !is_blank(text))
}

fn is_a_blind_yes(control: &Control) -> bool {
    let around = &control.surround;
    let is_nameless_answer = is_nameless(control) && around.is_in_dialog && only_asks(&around.says);
    is_nameless_answer || (is_said(control, is_consent) && yes_asks(around))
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
        || (buttons.iter().any(|name| is_consent(name)) && yes_asks(&control.surround));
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

fn asks_blind_to_go_on(control: &Control) -> bool {
    control.surround.is_in_dialog && yes_asks(&control.surround)
}

pub(crate) fn under_cover(
    CoverParams {
        control,
        verb,
        lang,
        address,
    }: CoverParams<'_>,
) -> Covered {
    let own = match verb {
        Verb::Scroll | Verb::Type | Verb::Attach => false,
        Verb::Click => press_asks(control, lang),
        Verb::Choose => choose_asks(control, lang),
        Verb::Enter => enter_asks(control, lang),
    };
    let is_carried = pressed_through(control, verb)
        .iter()
        .any(|carrier| press_asks(carrier, lang));
    let pressed = what_is_pressed(control, verb);
    let held = pressed.hold(Scene {
        pressed: control,
        lang,
        address,
    });
    let is_blind = pressed.goes_on && asks_blind_to_go_on(control);
    Covered {
        is_ask: own || is_carried || is_blind || held.is_some(),
        because: match held {
            Some(Hold::Because(cause)) => Some(cause),
            Some(Hold::Unsaid) | None => None,
        },
        is_page_read: pressed.is_page_read(),
    }
}

#[cfg(test)]
#[path = "tests/cover.rs"]
mod tests;
