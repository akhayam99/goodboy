use tauri::Url;

use super::carried::pressed_through;
use super::facts::{Control, Verb};
use super::never::origin_of_text;
use super::press_words::{is_harmless_name, is_title, leaves_an_editor, says_people, sends_a_text};
use super::words::{is_risky, is_risky_entry, is_risky_path};

pub(crate) struct AskParams<'a> {
    pub(crate) control: &'a Control,
    pub(crate) verb: Verb,
    pub(crate) origin: &'a str,
    pub(crate) lang: &'a str,
}

fn has_name(control: &Control) -> bool {
    !control.name.trim().is_empty()
}

fn has_submit_form(control: &Control) -> bool {
    control.form.as_ref().is_some_and(|form| form.has_submit)
}

fn is_search(control: &Control) -> bool {
    control.kind == "search" || control.role == "searchbox"
}

fn is_link(control: &Control) -> bool {
    !control.href.is_empty()
}

fn has_opener_shape(control: &Control) -> bool {
    control.role == "tab" || control.tag == "summary" || control.has_popup || is_menu_entry(control)
}

fn is_menu_item(control: &Control) -> bool {
    control.role == "menuitem"
}

fn is_menu_entry(control: &Control) -> bool {
    is_menu_item(control) || control.role == "option"
}

fn is_opener(control: &Control) -> bool {
    control.tag != "label" && !control.is_forwarded && has_opener_shape(control)
}

fn is_in_link(control: &Control) -> bool {
    control.carriers.iter().any(is_link)
}

fn entry_asks(control: &Control, lang: &str) -> bool {
    let is_harmless = match is_menu_item(control) {
        true => control.has_popup || is_in_link(control),
        false => !control.has_hook && has_submit_form(control),
    };
    !is_harmless || is_risky_entry(&control.name) || is_lang_without_words(lang)
}

fn opener_asks(control: &Control, lang: &str) -> bool {
    is_risky(&control.name)
        || (is_in_link(control) && control.has_hook)
        || (is_menu_entry(control) && entry_asks(control, lang))
}

const LANGS_WITH_WORDS: [&str; 6] = ["en", "it", "de", "fr", "es", "pt"];

fn is_lang_without_words(lang: &str) -> bool {
    let primary = lang
        .split(['-', '_'])
        .next()
        .unwrap_or_default()
        .trim()
        .to_lowercase();
    !primary.is_empty() && !LANGS_WITH_WORDS.contains(&primary.as_str())
}

fn is_odd_target(control: &Control) -> bool {
    !matches!(control.target.as_str(), "" | "_self" | "_blank" | "blank")
}

fn is_odd_href(control: &Control) -> bool {
    let raw = control.href_raw.trim().to_lowercase();
    let is_fragment = raw.starts_with('#') && !raw.starts_with("#/");
    raw.is_empty() || is_fragment || raw.starts_with("javascript:")
}

fn is_tick(control: &Control) -> bool {
    matches!(control.kind.as_str(), "checkbox" | "radio")
        || matches!(control.role.as_str(), "checkbox" | "switch" | "radio")
}

fn target_of(href: &str) -> String {
    Url::parse(href)
        .map(|url| {
            format!(
                "{} {} {}",
                url.path(),
                url.query().unwrap_or_default(),
                url.fragment().unwrap_or_default()
            )
        })
        .unwrap_or_default()
}

fn is_risky_link(control: &Control) -> bool {
    is_risky(&control.name) || is_risky_path(&target_of(&control.href))
}

fn is_gentle_get(control: &Control, origin: &str) -> bool {
    control.form.as_ref().is_some_and(|form| {
        form.method == "get"
            && origin_of_text(&form.action).as_deref() == Some(origin)
            && !is_risky_path(&target_of(&form.action))
    })
}

fn is_button(control: &Control) -> bool {
    control.tag == "button"
        || (control.tag == "input" && control.kind == "button")
        || matches!(control.role.as_str(), "button" | "menuitem")
}

fn says(control: &Control, is_known: impl Fn(&str) -> bool) -> bool {
    is_known(&control.name) && (control.visible.trim().is_empty() || is_known(&control.visible))
}

const CUT_AT: usize = 200;

fn has_cut_name(control: &Control) -> bool {
    [&control.name, &control.visible]
        .iter()
        .any(|text| text.encode_utf16().count() >= CUT_AT)
}

fn is_pick(control: &Control, verb: Verb) -> bool {
    let is_picking = |one: &Control| {
        is_tick(one)
            || matches!(
                one.role.as_str(),
                "option" | "menuitemcheckbox" | "menuitemradio"
            )
    };
    match verb {
        Verb::Choose => true,
        Verb::Click | Verb::Enter => {
            is_picking(control) || pressed_through(control, verb).iter().any(is_picking)
        }
        Verb::Type | Verb::Scroll | Verb::Attach => false,
    }
}

fn may_name_people(control: &Control, verb: Verb) -> bool {
    let is_one_line = !control.is_multiline && !says(control, is_title);
    verb == Verb::Type
        && (is_one_line
            || [&control.name, &control.visible, &control.field_name]
                .iter()
                .any(|text| says_people(text)))
}

pub(crate) fn widens_a_save(control: &Control, verb: Verb) -> bool {
    is_pick(control, verb) || may_name_people(control, verb)
}

fn is_harmless_button(control: &Control, lang: &str) -> bool {
    if !is_button(control) || control.is_forwarded || control.has_method || is_tick(control) {
        return false;
    }
    if is_lang_without_words(lang) {
        return false;
    }
    says(control, is_harmless_name)
        || (control.surround.has_field && says(control, leaves_an_editor))
}

fn click_asks(control: &Control, origin: &str, lang: &str) -> bool {
    if !has_name(control) || control.is_submit {
        return true;
    }
    if is_link(control) {
        let is_same = origin_of_text(&control.href).as_deref() == Some(origin);
        return !is_same
            || is_odd_href(control)
            || is_odd_target(control)
            || control.has_hook
            || has_cut_name(control)
            || is_lang_without_words(lang)
            || is_risky_link(control)
            || (is_menu_entry(control) && is_risky_entry(&control.name));
    }
    let is_field = control.is_editable && !is_tick(control) && !is_button(control);
    if is_field {
        return false;
    }
    if has_cut_name(control) {
        return true;
    }
    if is_harmless_button(control, lang) {
        return false;
    }
    if is_opener(control) {
        return opener_asks(control, lang);
    }
    if is_tick(control) {
        return control.has_hook || !has_submit_form(control);
    }
    true
}

fn type_asks(control: &Control) -> bool {
    if !has_name(control) {
        return true;
    }
    if is_search(control) {
        return false;
    }
    !has_submit_form(control)
        && !control
            .surround
            .buttons
            .iter()
            .any(|name| sends_a_text(name))
}

const MAX_UNASKED_CHARS: usize = 200;
const MAX_UNASKED_CHARS_IN_LEND: usize = 1_000;
const MAX_COVERED_CHARS: usize = 5_000;

fn is_search_box(control: &Control) -> bool {
    is_search(control) && !control.is_multiline
}

pub(crate) fn unasked_chars(control: &Control, text: &str) -> usize {
    match is_search_box(control) {
        true => 0,
        false => control.adds.unwrap_or(usize::MAX).min(text.chars().count()),
    }
}

fn is_over_the_lend(chars: usize, typed_before: usize) -> bool {
    chars > 0 && typed_before.saturating_add(chars) > MAX_UNASKED_CHARS_IN_LEND
}

pub(crate) struct Typing<'a> {
    pub(crate) control: &'a Control,
    pub(crate) text: &'a str,
    pub(crate) typed_before: usize,
    pub(crate) is_cover_open: bool,
}

pub(crate) fn is_long_typing(
    Typing {
        control,
        text,
        typed_before,
        is_cover_open,
    }: Typing<'_>,
) -> bool {
    let chars = unasked_chars(control, text);
    if is_cover_open {
        return chars > 0 && typed_before.saturating_add(chars) > MAX_COVERED_CHARS;
    }
    chars > MAX_UNASKED_CHARS || is_over_the_lend(chars, typed_before)
}

pub(crate) fn typed_after(typed_before: usize, chars: usize, is_asked: bool) -> usize {
    match (is_asked, is_over_the_lend(chars, typed_before)) {
        (true, true) => 0,
        (true, false) => typed_before,
        (false, _) => typed_before.saturating_add(chars),
    }
}

fn choose_asks(control: &Control) -> bool {
    !has_name(control) || control.has_hook || !has_submit_form(control)
}

fn enter_asks(control: &Control, origin: &str, lang: &str) -> bool {
    if !has_name(control) {
        return true;
    }
    if !control.is_editable {
        return click_asks(control, origin, lang);
    }
    match (&control.form, is_search(control)) {
        (None, is_search) => !is_search,
        (Some(_), _) => !is_gentle_get(control, origin),
    }
}

pub(crate) fn needs_ask(
    AskParams {
        control,
        verb,
        origin,
        lang,
    }: AskParams<'_>,
) -> bool {
    let own = match verb {
        Verb::Scroll => false,
        Verb::Click => click_asks(control, origin, lang),
        Verb::Type => type_asks(control),
        Verb::Choose => choose_asks(control),
        Verb::Enter => enter_asks(control, origin, lang),
        Verb::Attach => true,
    };
    own || pressed_through(control, verb)
        .iter()
        .any(|carrier| click_asks(carrier, origin, lang))
}

#[cfg(test)]
#[path = "tests/rule.rs"]
mod tests;
