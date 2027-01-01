use tauri::Url;

use super::consent_words::{
    asks_if_sure, has_no_way_back, is_consent, is_going_on, is_submit_word,
};
use super::cover_words::{is_heavy_label, is_heavy_place, says_the_closed_list};
use super::facts::{Control, Reading, Surround, Verb};
use super::pay_words::may_commit_to_pay;
use super::press_words::has_unread_letters;
use super::result_words::says_what_will_happen;
use super::rule::{is_button, is_lang_without_words, is_search, is_text_field, is_tick};
use super::text::{is_blank, shown};
use super::wire::AskCause;
use super::words::tokens;

const MAX_QUOTE_CHARS: usize = 80;
const MAX_NAME_WORDS: usize = 5;

#[derive(Clone, Copy)]
pub(super) struct Scene<'a> {
    pub(super) pressed: &'a Control,
    pub(super) lang: &'a str,
    pub(super) address: &'a str,
}

#[derive(Debug, PartialEq, Eq)]
pub(super) enum Hold {
    Because(AskCause),
    Unsaid,
}

pub(super) fn leads_to(address: &str, is_known: impl Fn(&str) -> bool) -> bool {
    let Ok(url) = Url::parse(address) else {
        return false;
    };
    let has_known_query = url
        .query_pairs()
        .any(|(key, value)| is_known(&key) || is_known(&value));
    has_known_query
        || url.path().split('/').any(&is_known)
        || url
            .fragment()
            .unwrap_or_default()
            .split(['/', '?', '&', '='])
            .any(&is_known)
}

fn place_of(address: &str) -> String {
    let Ok(url) = Url::parse(address) else {
        return String::new();
    };
    let route = url
        .fragment()
        .filter(|fragment| fragment.trim_start_matches('!').starts_with('/'))
        .map(|fragment| format!("#{}", fragment.split('?').next().unwrap_or_default()))
        .unwrap_or_default();
    shown(&format!("{}{route}", url.path()), MAX_QUOTE_CHARS)
}

fn heavy_place_of(
    Scene {
        pressed, address, ..
    }: Scene<'_>,
) -> Option<String> {
    let senders = std::iter::once(pressed).chain(&pressed.carriers);
    let targets = senders.flat_map(|one| {
        let action = one.form.as_ref().map(|form| form.action.as_str());
        action.into_iter().chain(std::iter::once(one.href.as_str()))
    });
    targets
        .chain(std::iter::once(address))
        .chain(pressed.frames.iter().map(String::as_str))
        .find(|one| leads_to(one, |part| is_heavy_label(part) || is_heavy_place(part)))
        .map(place_of)
}

fn is_unread(reading: &Reading, lang: &str) -> bool {
    reading.is_partly_read
        || is_lang_without_words(lang)
        || reading.langs.iter().any(|lang| is_lang_without_words(lang))
        || has_unread_letters(&reading.says)
}

fn says_more(reading: &Reading, around: &Surround) -> bool {
    let near = match reading.near.is_empty() {
        true => &reading.says,
        false => &reading.near,
    };
    [near, &around.says].into_iter().any(|text| {
        says_the_closed_list(text) || has_no_way_back(text) || says_what_will_happen(text)
    }) || asks_if_sure(&reading.says)
        || reading.has_lone_contact
}

fn quoted(text: &str, cause: impl Fn(String) -> AskCause) -> Option<Hold> {
    (!text.is_empty()).then(|| Hold::Because(cause(shown(text, MAX_QUOTE_CHARS))))
}

fn hold_to_go_on(scene: Scene<'_>) -> Option<Hold> {
    let Some(reading) = &scene.pressed.reading else {
        return Some(Hold::Because(AskCause::Unread));
    };
    quoted(&reading.money, AskCause::Money)
        .or_else(|| quoted(&reading.access, AskCause::Access))
        .or_else(|| heavy_place_of(scene).map(|place| Hold::Because(AskCause::Address(place))))
        .or_else(|| is_unread(reading, scene.lang).then_some(Hold::Because(AskCause::Unread)))
        .or_else(|| says_more(reading, &scene.pressed.surround).then_some(Hold::Unsaid))
}

fn hold_to_consent(Scene { pressed, .. }: Scene<'_>) -> Option<Hold> {
    if !pressed.surround.is_in_dialog {
        return None;
    }
    let Some(reading) = &pressed.reading else {
        return Some(Hold::Because(AskCause::Unread));
    };
    quoted(&reading.dialog_money, AskCause::Money)
        .or_else(|| quoted(&reading.dialog_access, AskCause::Access))
}

fn hold_to_submit(scene: Scene<'_>) -> Option<Hold> {
    let reading = scene.pressed.reading.as_ref()?;
    quoted(&reading.money, AskCause::Money).or_else(|| {
        reading
            .has_other_site
            .then_some(Hold::Because(AskCause::Unread))
    })
}

fn hold_to_pay(Scene { pressed, .. }: Scene<'_>) -> Option<Hold> {
    let reading = pressed.reading.as_ref()?;
    if reading.has_amount {
        return quoted(&reading.money, AskCause::Money);
    }
    reading
        .has_other_site
        .then_some(Hold::Because(AskCause::Unread))
}

fn names_an_amount(control: &Control, verb: Verb) -> bool {
    let is_named = control
        .reading
        .as_ref()
        .is_some_and(|reading| reading.has_amount_in_name);
    let is_choice = is_tick(control) || matches!(control.role.as_str(), "option" | "tab");
    is_named
        && match verb {
            Verb::Enter if control.is_editable => !is_search(control),
            Verb::Click | Verb::Enter => !is_choice && !is_text_field(control) && is_short(control),
            _ => false,
        }
}

fn is_short(control: &Control) -> bool {
    is_button(control) || control.is_submit || tokens(&control.name).len() <= MAX_NAME_WORDS
}

pub(super) struct Pressed {
    pub(super) goes_on: bool,
    pub(super) submits: bool,
    consents: bool,
    may_pay: bool,
    names_an_amount: bool,
}

pub(super) fn what_is_pressed(control: &Control, verb: Verb) -> Pressed {
    let is_press = matches!(verb, Verb::Click | Verb::Enter);
    let of_button = |one: &Control| {
        let names = [&one.name, &one.visible].into_iter().chain(&one.pressed);
        names.cloned().collect::<Vec<_>>()
    };
    let names: Vec<String> = match (verb, control.is_editable) {
        (Verb::Enter, true) => control.surround.buttons.clone(),
        (Verb::Click | Verb::Enter, _) => std::iter::once(control)
            .chain(&control.carriers)
            .flat_map(of_button)
            .collect(),
        _ => Vec::new(),
    };
    let is_nameless = !control.is_editable && names.iter().all(|name| is_blank(name));
    Pressed {
        consents: (is_press && is_nameless) || names.iter().any(|name| is_consent(name)),
        may_pay: !(control.is_editable && is_search(control))
            && names.iter().any(|name| may_commit_to_pay(name)),
        names_an_amount: names_an_amount(control, verb),
        goes_on: names.iter().any(|name| is_going_on(name)),
        submits: !(control.is_editable && is_search(control))
            && names.iter().any(|name| is_submit_word(name)),
    }
}

impl Pressed {
    pub(super) fn is_page_read(&self) -> bool {
        self.goes_on || self.submits || self.may_pay || self.names_an_amount
    }

    pub(super) fn hold(&self, scene: Scene<'_>) -> Option<Hold> {
        if let Some(held) = self.consents.then(|| hold_to_consent(scene)).flatten() {
            return Some(held);
        }
        let going_on = self.goes_on.then(|| hold_to_go_on(scene)).flatten();
        let paying = || self.may_pay.then(|| hold_to_pay(scene)).flatten();
        going_on
            .or_else(|| self.submits.then(|| hold_to_submit(scene)).flatten())
            .or_else(paying)
            .or(self.names_an_amount.then_some(Hold::Unsaid))
    }
}

#[cfg(test)]
#[path = "tests/going_on.rs"]
mod tests;
