use serde::{Deserialize, Serialize};

use super::landing::Sight;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum Verb {
    Click,
    Type,
    Choose,
    Enter,
    Scroll,
    Attach,
}

impl Verb {
    pub(crate) fn script_op(self) -> &'static str {
        match self {
            Verb::Click => "click",
            Verb::Type => "type",
            Verb::Choose => "choose",
            Verb::Enter => "enter",
            Verb::Scroll => "scroll",
            Verb::Attach => "attach",
        }
    }

    pub(crate) fn outline_op(self) -> &'static str {
        match self {
            Verb::Attach => "point",
            _ => "outline",
        }
    }

    pub(crate) fn writes(self) -> bool {
        matches!(self, Verb::Type | Verb::Choose | Verb::Attach)
    }

    pub(crate) fn from_word(word: &str) -> Option<Self> {
        match word {
            "click" => Some(Verb::Click),
            "type" => Some(Verb::Type),
            "choose" => Some(Verb::Choose),
            "enter" => Some(Verb::Enter),
            "scroll" => Some(Verb::Scroll),
            "attach" => Some(Verb::Attach),
            _ => None,
        }
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct FormField {
    pub(crate) label: String,
    pub(crate) value: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct FormFacts {
    pub(crate) method: String,
    pub(crate) action: String,
    pub(crate) has_submit: bool,
    pub(crate) target: String,
    pub(crate) fields: Vec<FormField>,
    pub(crate) more: usize,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Surround {
    pub(crate) has_field: bool,
    pub(crate) is_in_dialog: bool,
    pub(crate) is_partly_read: bool,
    pub(crate) says: String,
    pub(crate) langs: Vec<String>,
    pub(crate) buttons: Vec<String>,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Reading {
    pub(crate) says: String,
    pub(crate) near: String,
    pub(crate) is_partly_read: bool,
    pub(crate) langs: Vec<String>,
    pub(crate) money: String,
    pub(crate) access: String,
    pub(crate) has_lone_contact: bool,
    pub(crate) has_amount: bool,
    pub(crate) has_amount_in_name: bool,
    pub(crate) has_other_site: bool,
    pub(crate) dialog_money: String,
    pub(crate) dialog_access: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct Control {
    #[serde(rename = "ref")]
    pub(crate) reference: String,
    pub(crate) tag: String,
    pub(crate) role: String,
    #[serde(rename = "type")]
    pub(crate) kind: String,
    pub(crate) name: String,
    pub(crate) value: String,
    pub(crate) holds: usize,
    pub(crate) holds_more: bool,
    pub(crate) whole: String,
    pub(crate) options: Vec<String>,
    pub(crate) picks: String,
    pub(crate) pressed: Vec<String>,
    pub(crate) langs: Vec<String>,
    pub(crate) frames: Vec<String>,
    pub(crate) is_on: bool,
    pub(crate) is_disabled: bool,
    pub(crate) is_covered: bool,
    pub(crate) is_drop_zone: bool,
    pub(crate) is_editable: bool,
    pub(crate) is_multiline: bool,
    pub(crate) href: String,
    pub(crate) href_raw: String,
    pub(crate) target: String,
    pub(crate) has_download: bool,
    pub(crate) has_popup: bool,
    pub(crate) has_hook: bool,
    pub(crate) has_method: bool,
    pub(crate) visible: String,
    pub(crate) autocomplete: String,
    pub(crate) field_name: String,
    pub(crate) is_submit: bool,
    pub(crate) is_forwarded: bool,
    pub(crate) is_secret: bool,
    pub(crate) form: Option<FormFacts>,
    pub(crate) surround: Surround,
    pub(crate) reading: Option<Reading>,
    pub(crate) adds: Option<usize>,
    pub(crate) carriers: Vec<Control>,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct PageFacts {
    pub(crate) url: String,
    pub(crate) title: String,
    pub(crate) has_password: bool,
    pub(crate) lang: String,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct ControlList {
    pub(crate) page: PageFacts,
    pub(crate) controls: Vec<Control>,
    pub(crate) error: Option<String>,
    pub(crate) is_cut: bool,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct ControlRead {
    pub(crate) page: PageFacts,
    pub(crate) control: Option<Control>,
    pub(crate) bound: String,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct FieldRead {
    pub(crate) text: String,
    pub(crate) characters: usize,
    pub(crate) is_as_typed: bool,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub(crate) struct ActOutcome {
    pub(crate) ok: bool,
    pub(crate) field: Option<FieldRead>,
    pub(crate) error: Option<String>,
    pub(crate) goal: String,
    pub(crate) way: String,
    pub(crate) landed: Option<Sight>,
    pub(crate) name: String,
    pub(crate) refs: Vec<String>,
    pub(crate) is_changed: bool,
    pub(crate) before: PageFacts,
    pub(crate) after: PageFacts,
}

pub(crate) fn parse<T: serde::de::DeserializeOwned>(raw: &str) -> Option<T> {
    let value: serde_json::Value = serde_json::from_str(raw.trim()).ok()?;
    match value {
        serde_json::Value::String(inner) => serde_json::from_str(&inner).ok(),
        object @ serde_json::Value::Object(_) => serde_json::from_value(object).ok(),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn reads_a_control_the_page_script_described() {
        let raw = json!({
            "ref": "e3", "tag": "input", "role": "", "type": "text", "name": "Customer",
            "value": "Acme", "isEditable": true, "hrefRaw": "",
            "form": { "method": "post", "action": "https://acme.test/x", "hasSubmit": true,
                      "fields": [{ "label": "Customer", "value": "Acme" }] }
        })
        .to_string();

        let control: Control = parse(&raw).expect("reads");

        assert_eq!(control.reference, "e3");
        assert_eq!(control.kind, "text");
        assert!(control.is_editable);
        assert!(!control.is_covered);
        assert_eq!(control.form.expect("form").fields[0].label, "Customer");
    }

    #[test]
    fn reads_an_answer_the_script_returned_as_text_or_as_an_object() {
        let inner = json!({ "page": { "url": "https://acme.test/", "title": "Orders" } });

        let as_text: ControlList = parse(&json!(inner.to_string()).to_string()).expect("text");
        let as_object: ControlList = parse(&inner.to_string()).expect("object");

        assert_eq!(as_text.page.title, "Orders");
        assert_eq!(as_object.page.url, "https://acme.test/");
    }

    #[test]
    fn reads_nothing_from_an_answer_that_is_not_an_object() {
        assert!(parse::<ControlList>("").is_none());
        assert!(parse::<ControlList>("42").is_none());
        assert!(parse::<ControlList>("\"\"").is_none());
    }

    #[test]
    fn names_the_six_verbs_both_ways() {
        for (word, verb) in [
            ("click", Verb::Click),
            ("type", Verb::Type),
            ("choose", Verb::Choose),
            ("enter", Verb::Enter),
            ("scroll", Verb::Scroll),
            ("attach", Verb::Attach),
        ] {
            assert_eq!(Verb::from_word(word), Some(verb));
            assert_eq!(verb.script_op(), word);
        }
        assert_eq!(Verb::from_word("go"), None);
    }
}
