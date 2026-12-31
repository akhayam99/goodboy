use super::facts::{Control, Verb};
use super::text::{shown, MAX_LINE_CHARS};

pub(crate) fn pressed_through(control: &Control, verb: Verb) -> &[Control] {
    match verb {
        Verb::Enter if control.is_editable => &[],
        Verb::Click | Verb::Enter => &control.carriers,
        Verb::Type | Verb::Choose | Verb::Scroll | Verb::Attach => &[],
    }
}

pub(crate) fn sender_of(control: &Control, verb: Verb) -> &Control {
    if control.is_submit {
        return control;
    }
    pressed_through(control, verb)
        .iter()
        .find(|carrier| carrier.is_submit)
        .unwrap_or(control)
}

fn words_of(text: &str) -> Vec<String> {
    text.split_whitespace().map(str::to_lowercase).collect()
}

fn own_labels_of(control: &Control) -> (String, Option<String>) {
    let name = shown(&control.name, MAX_LINE_CHARS);
    let visible = shown(&control.visible, MAX_LINE_CHARS);
    let pressed = control
        .pressed
        .iter()
        .map(|text| shown(text, MAX_LINE_CHARS))
        .find(|text| !text.is_empty() && words_of(text) != words_of(&name));
    if let Some(pressed) = pressed {
        return (pressed, (!name.is_empty()).then_some(name));
    }
    if visible.is_empty() || words_of(&visible) == words_of(&name) {
        return (name, None);
    }
    let other = (!name.is_empty()).then_some(name);
    (visible, other)
}

fn is_button_or_link(control: &Control) -> bool {
    matches!(control.tag.as_str(), "button" | "summary")
        || matches!(control.role.as_str(), "button" | "link")
}

fn named_carrier_of(control: &Control, verb: Verb) -> Option<&Control> {
    let carriers = pressed_through(control, verb);
    carriers
        .iter()
        .find(|carrier| carrier.is_submit || !carrier.href.is_empty())
        .or_else(|| carriers.iter().find(|carrier| is_button_or_link(carrier)))
}

pub(crate) fn labels_of(control: Option<&Control>, verb: Verb) -> (String, Option<String>) {
    let Some(control) = control else {
        return (String::new(), None);
    };
    let (label, also) = own_labels_of(control);
    let Some((around, around_also)) = named_carrier_of(control, verb).map(own_labels_of) else {
        return (label, also);
    };
    let known = words_of(&format!("{label} {}", also.as_deref().unwrap_or_default()));
    let says_more = [Some(&around), around_also.as_ref()]
        .into_iter()
        .flatten()
        .any(|text| words_of(text).iter().any(|word| !known.contains(word)));
    if !says_more {
        return (label, also);
    }
    let inner = (!label.is_empty()).then_some(label);
    (around, around_also.or(inner))
}
