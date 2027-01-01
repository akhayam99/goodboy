use serde::Serialize;

use super::facts::Verb;
use super::step::StepNow;
use crate::browser::registry::ReadyNote;

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct LastAct {
    pub(crate) at: i64,
    pub(crate) kind: Verb,
    pub(crate) label: String,
    pub(crate) text: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct AskField {
    pub(crate) label: String,
    pub(crate) value: String,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "kind", content = "quote")]
pub(crate) enum AskCause {
    Money(String),
    Access(String),
    Address(String),
    Unread,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Ask {
    pub(crate) id: String,
    pub(crate) kind: Verb,
    pub(crate) label: String,
    pub(crate) text: Option<String>,
    pub(crate) asked_at: i64,
    pub(crate) also: Option<String>,
    pub(crate) to: Option<String>,
    pub(crate) fields: Vec<AskField>,
    pub(crate) more_fields: usize,
    pub(crate) is_replacing: bool,
    pub(crate) because: Option<AskCause>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum AskEnd {
    PageMoved,
    PageChanged,
    ControlGone,
    Covered,
    PageSlow,
    Failed,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ActView {
    pub(crate) can_act: bool,
    pub(crate) is_act_supported: bool,
    pub(crate) last_act: Option<LastAct>,
    pub(crate) now: Option<StepNow>,
    pub(crate) ask: Option<Ask>,
    pub(crate) is_at_sign_in: bool,
    pub(crate) is_away: bool,
    pub(crate) place: Option<String>,
    pub(crate) is_insecure: bool,
    pub(crate) is_ready: bool,
    pub(crate) ask_end: Option<AskEnd>,
}

impl ActView {
    pub(crate) fn fresh() -> Self {
        Self {
            is_act_supported: crate::platform::web_act::is_supported(),
            ..Self::default()
        }
    }

    pub(crate) fn is_awake(&self) -> bool {
        !self.is_away && !self.is_at_sign_in
    }

    pub(crate) fn set_at_sign_in(&mut self, is_at_sign_in: bool) {
        self.is_at_sign_in = is_at_sign_in;
        self.is_ready = self.is_ready && !is_at_sign_in;
    }

    pub(crate) fn forget_place(&mut self) {
        self.place = None;
        self.is_insecure = false;
    }

    pub(crate) fn note_look(&mut self, note: &ReadyNote<'_>) {
        if note.is_at_sign_in {
            self.set_at_sign_in(true);
            self.forget_place();
            return;
        }
        if !note.is_settled {
            return;
        }
        self.set_at_sign_in(false);
        self.is_ready = !self.is_away;
        self.place = (self.is_away && note.can_lend).then(|| note.place.to_string());
        self.is_insecure = self.is_away && !note.can_lend;
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::browser::act::step::StepWhat;
    use crate::util::wire_shape::assert_wire_value;

    #[test]
    fn wire_shape_act_view() {
        let view = ActView {
            can_act: true,
            is_act_supported: true,
            last_act: Some(LastAct {
                at: 1_000,
                kind: Verb::Type,
                label: "Customer".into(),
                text: Some("Northwind 42".into()),
            }),
            now: Some(StepNow {
                step_id: "st-1".into(),
                what: StepWhat::Type,
                label: Some("Customer".into()),
                option: None,
                characters: Some(12),
                lines: Some(1),
                files: vec![],
                started_at: 1_500,
            }),
            ask: Some(Ask {
                id: "ask-1".into(),
                kind: Verb::Click,
                label: "Send invoice".into(),
                text: None,
                asked_at: 2_000,
                also: Some("Submit".into()),
                to: Some("/billing".into()),
                fields: vec![AskField {
                    label: "Customer".into(),
                    value: "Acme".into(),
                }],
                more_fields: 11,
                is_replacing: false,
                because: Some(AskCause::Money("Total 240 EUR".into())),
            }),
            is_at_sign_in: false,
            is_away: false,
            place: Some("https://www.acme.test".into()),
            is_insecure: false,
            is_ready: true,
            ask_end: Some(AskEnd::PageMoved),
        };

        assert_wire_value(
            &view,
            json!({
                "canAct": true,
                "isActSupported": true,
                "lastAct": { "at": 1000, "kind": "type", "label": "Customer", "text": "Northwind 42" },
                "now": {
                    "stepId": "st-1", "what": "type", "label": "Customer", "option": null,
                    "characters": 12, "lines": 1, "files": [], "startedAt": 1500
                },
                "ask": {
                    "id": "ask-1", "kind": "click", "label": "Send invoice", "text": null,
                    "askedAt": 2000, "also": "Submit", "to": "/billing", "fields": [{ "label": "Customer", "value": "Acme" }],
                    "moreFields": 11, "isReplacing": false,
                    "because": { "kind": "money", "quote": "Total 240 EUR" }
                },
                "isAtSignIn": false,
                "isAway": false,
                "place": "https://www.acme.test",
                "isInsecure": false,
                "isReady": true,
                "askEnd": "pageMoved",
            }),
        );
    }

    #[test]
    fn wire_shape_a_fresh_view_is_read_only_with_nothing_to_say() {
        assert_wire_value(
            &ActView::fresh(),
            json!({
                "canAct": false,
                "isActSupported": cfg!(target_os = "macos"),
                "lastAct": null,
                "now": null,
                "ask": null,
                "isAtSignIn": false,
                "isAway": false,
                "place": null,
                "isInsecure": false,
                "isReady": false,
                "askEnd": null,
            }),
        );
    }

    #[test]
    fn wire_shape_why_an_ask_is_there() {
        for (cause, wire) in [
            (
                AskCause::Access("Your account".into()),
                json!({ "kind": "access", "quote": "Your account" }),
            ),
            (
                AskCause::Address("/checkout".into()),
                json!({ "kind": "address", "quote": "/checkout" }),
            ),
            (AskCause::Unread, json!({ "kind": "unread" })),
        ] {
            assert_wire_value(&cause, wire);
        }
    }

    #[test]
    fn names_every_verb_a_line_can_say() {
        for (verb, word) in [
            (Verb::Click, "click"),
            (Verb::Type, "type"),
            (Verb::Choose, "choose"),
            (Verb::Enter, "enter"),
            (Verb::Scroll, "scroll"),
            (Verb::Attach, "attach"),
        ] {
            assert_eq!(serde_json::to_value(verb).expect("encodes"), json!(word));
        }
    }
}
