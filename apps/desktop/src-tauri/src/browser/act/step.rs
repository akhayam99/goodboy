use serde::Serialize;

use super::facts::{Control, Verb};
use super::files::FileWhy;
use super::gate::Refusal;
use super::landing::{Landing, Trouble};
use super::never::Never;
use super::press_words::{is_harmless_name, sends_a_text};
use super::text::{is_blank, shown};

pub(crate) const STEP_EVENT: &str = "browser://step";

const MAX_STEP_LABEL: usize = 80;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum StepWhat {
    Follow,
    Click,
    Type,
    Empty,
    Choose,
    Enter,
    Scroll,
    Read,
    Attach,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum StepOutcome {
    Done,
    Failed,
    Refused,
    Ended,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum StepReason {
    Gone,
    Changed,
    Moved,
    Covered,
    NotTypable,
    FocusMoved,
    NoOption,
    Slow,
    SignIn,
    Away,
    Never,
    FileRefused,
    NoFileField,
    NotFileField,
    OneFileOnly,
    NoAnswer,
    Disabled,
    UploadFailed,
    UploadUnfinished,
    FileTurnedDown,
    StillUploading,
    NothingNew,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StepNow {
    pub(crate) step_id: String,
    pub(crate) what: StepWhat,
    pub(crate) label: Option<String>,
    pub(crate) option: Option<String>,
    pub(crate) characters: Option<usize>,
    pub(crate) lines: Option<usize>,
    pub(crate) files: Vec<String>,
    pub(crate) started_at: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct StepNote {
    #[serde(flatten)]
    pub(crate) step: StepNow,
    pub(crate) session_id: String,
    pub(crate) tab_id: String,
    pub(crate) run_id: Option<String>,
    pub(crate) site: String,
    pub(crate) is_save: bool,
    pub(crate) outcome: StepOutcome,
    pub(crate) reason: Option<StepReason>,
    pub(crate) at: i64,
}

pub(crate) struct StepParams<'a> {
    pub(crate) step_id: String,
    pub(crate) verb: Verb,
    pub(crate) control: Option<&'a Control>,
    pub(crate) label: &'a str,
    pub(crate) text: Option<&'a str>,
    pub(crate) option: Option<&'a str>,
    pub(crate) to: Option<&'a str>,
    pub(crate) files: Vec<String>,
    pub(crate) now_ms: i64,
}

fn what_of(verb: Verb, control: Option<&Control>, text: Option<&str>) -> StepWhat {
    let is_link = control.is_some_and(|control| {
        !control.href.is_empty()
            || control
                .carriers
                .iter()
                .any(|carrier| !carrier.href.is_empty())
    });
    match verb {
        Verb::Click if is_link => StepWhat::Follow,
        Verb::Click => StepWhat::Click,
        Verb::Type if text.is_some_and(is_blank) => StepWhat::Empty,
        Verb::Type => StepWhat::Type,
        Verb::Choose => StepWhat::Choose,
        Verb::Enter => StepWhat::Enter,
        Verb::Scroll => StepWhat::Scroll,
        Verb::Attach => StepWhat::Attach,
    }
}

fn label_of(label: &str) -> Option<String> {
    let label = shown(label, MAX_STEP_LABEL);
    (!label.is_empty()).then_some(label)
}

pub(crate) fn step_of(
    StepParams {
        step_id,
        verb,
        control,
        label,
        text,
        option,
        to,
        files,
        now_ms,
    }: StepParams<'_>,
) -> StepNow {
    let what = what_of(verb, control, text);
    let typed = text.filter(|_| what == StepWhat::Type);
    let option = match what {
        StepWhat::Choose => option.and_then(label_of),
        StepWhat::Scroll => to.map(str::to_string),
        _ => None,
    };
    StepNow {
        step_id,
        what,
        label: label_of(label),
        option,
        characters: typed.map(|text| text.chars().count()),
        lines: typed.map(|text| text.trim_end().lines().count().max(1)),
        files,
        started_at: now_ms,
    }
}

pub(crate) fn is_saving(control: &Control, verb: Verb) -> bool {
    let is_search = control.kind == "search" || control.role == "searchbox";

    match verb {
        Verb::Enter if control.is_editable => !is_search,
        Verb::Click | Verb::Enter => {
            let is_saving_name = |text: &str| sends_a_text(text) && !is_harmless_name(text);
            control.is_submit || is_saving_name(&control.name) || is_saving_name(&control.visible)
        }
        Verb::Type | Verb::Choose | Verb::Scroll | Verb::Attach => false,
    }
}

pub(crate) fn read_step(step_id: String, now_ms: i64) -> StepNow {
    StepNow {
        step_id,
        what: StepWhat::Read,
        label: None,
        option: None,
        characters: None,
        lines: None,
        files: vec![],
        started_at: now_ms,
    }
}

pub(crate) fn landing_reason_of(landing: &Landing) -> Option<StepReason> {
    match landing {
        Landing::Attached { .. } => None,
        Landing::Uploading(_) => Some(StepReason::StillUploading),
        Landing::Stuck(Trouble::Failed(_)) => Some(StepReason::UploadFailed),
        Landing::Stuck(Trouble::Said(_)) => Some(StepReason::FileTurnedDown),
        Landing::Stuck(Trouble::Ignored) => Some(StepReason::UploadUnfinished),
        Landing::Stuck(Trouble::NoAnswer(_) | Trouble::LeftAlone) => {
            Some(StepReason::UploadUnfinished)
        }
    }
}

pub(crate) fn reason_of(refusal: &Refusal) -> Option<StepReason> {
    match refusal {
        Refusal::Gone => Some(StepReason::Gone),
        Refusal::Changed => Some(StepReason::Changed),
        Refusal::Moved => Some(StepReason::Moved),
        Refusal::Never(Never::Covered) => Some(StepReason::Covered),
        Refusal::Never(Never::Disabled) => Some(StepReason::Disabled),
        Refusal::Never(_) => Some(StepReason::Never),
        Refusal::NotTypable | Refusal::WrongFormat | Refusal::NoEnd => Some(StepReason::NotTypable),
        Refusal::FocusMoved => Some(StepReason::FocusMoved),
        Refusal::NoOption | Refusal::NotChoosable => Some(StepReason::NoOption),
        Refusal::PageDidNotAnswer | Refusal::Unreadable => Some(StepReason::Slow),
        Refusal::NoAnswer => Some(StepReason::NoAnswer),
        Refusal::SignIn => Some(StepReason::SignIn),
        Refusal::SiteLeft => Some(StepReason::Away),
        Refusal::NoFileField(refs) if refs.is_empty() => Some(StepReason::NoFileField),
        Refusal::NoFileField(_) => Some(StepReason::NotFileField),
        Refusal::NoChooser => Some(StepReason::NoFileField),
        Refusal::File(file) if file.why == FileWhy::TooManyForField => {
            Some(StepReason::OneFileOnly)
        }
        Refusal::File(_) | Refusal::OtherSite(_) => Some(StepReason::FileRefused),
        Refusal::NotLent
        | Refusal::ActOff
        | Refusal::Asleep
        | Refusal::WentAway
        | Refusal::Busy
        | Refusal::OpensChooser
        | Refusal::Text(_)
        | Refusal::NoText
        | Refusal::HoldsText
        | Refusal::Masked
        | Refusal::TurnEnded => None,
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;
    use crate::util::wire_shape::assert_wire_value;

    fn step(verb: Verb, label: &str, text: Option<&str>) -> StepNow {
        step_of(StepParams {
            step_id: "st-1".into(),
            verb,
            control: None,
            label,
            text,
            option: Some("Paid"),
            to: Some("down"),
            files: vec![],
            now_ms: 5,
        })
    }

    #[test]
    fn says_how_much_was_typed_and_never_what() {
        let typed = step(
            Verb::Type,
            "Description",
            Some("First line\nhunter2\nthird\n"),
        );

        assert_eq!((typed.characters, typed.lines), (Some(25), Some(3)));
        assert!(!serde_json::to_string(&typed)
            .expect("encodes")
            .contains("hunter2"));
        assert_eq!(
            step(Verb::Type, "Description", Some("\n")).what,
            StepWhat::Empty
        );
    }

    #[test]
    fn a_control_with_no_name_has_no_label_and_a_long_one_is_cut_and_redacted() {
        assert_eq!(step(Verb::Click, "  ", None).label, None);
        assert_eq!(
            step(Verb::Click, &"n".repeat(300), None)
                .label
                .map(|label| label.len()),
            Some(80)
        );
        let secret = step(Verb::Click, "password: hunter2hunter2", None);
        assert!(!secret.label.expect("a label").contains("hunter2"));
    }

    #[test]
    fn a_link_is_followed_and_a_scroll_says_where_to() {
        let link = Control {
            href: "https://acme.test/orders".into(),
            ..Control::default()
        };

        assert_eq!(what_of(Verb::Click, Some(&link), None), StepWhat::Follow);
        assert_eq!(step(Verb::Scroll, "", None).option.as_deref(), Some("down"));
        assert_eq!(
            step(Verb::Choose, "Status", None).option.as_deref(),
            Some("Paid")
        );
        assert_eq!(step(Verb::Click, "Edit", None).option, None);
    }

    #[test]
    fn a_press_that_may_send_the_page_counts_as_a_save() {
        let button = |name: &str, is_submit| Control {
            tag: "button".into(),
            name: name.into(),
            is_submit,
            ..Control::default()
        };
        let field = Control {
            is_editable: true,
            ..Control::default()
        };

        assert!(is_saving(&button("Save changes", false), Verb::Click));
        assert!(is_saving(&button("Continue", true), Verb::Click));
        assert!(is_saving(&field, Verb::Enter));
        assert!(!is_saving(&button("Edit", false), Verb::Click));
        assert!(!is_saving(&button("Edit comment", false), Verb::Click));
        assert!(!is_saving(&field, Verb::Type));
    }

    #[test]
    fn a_wrong_call_of_the_agent_is_no_step_and_a_page_that_said_no_is_one() {
        assert_eq!(reason_of(&Refusal::HoldsText), None);
        assert_eq!(reason_of(&Refusal::Busy), None);
        assert_eq!(reason_of(&Refusal::Gone), Some(StepReason::Gone));
        assert_eq!(
            reason_of(&Refusal::Never(Never::Secret)),
            Some(StepReason::Never)
        );
        assert_eq!(
            reason_of(&Refusal::Never(Never::Covered)),
            Some(StepReason::Covered)
        );
    }

    #[test]
    fn wire_shape_a_step_that_is_over() {
        let note = StepNote {
            step: step(Verb::Type, "Description", Some("Northwind")),
            session_id: "harborline".into(),
            tab_id: "t1".into(),
            run_id: Some("run-7".into()),
            site: "https://acme.test".into(),
            is_save: false,
            outcome: StepOutcome::Failed,
            reason: Some(StepReason::Gone),
            at: 9,
        };

        assert_wire_value(
            &note,
            json!({
                "stepId": "st-1", "what": "type", "label": "Description", "option": null,
                "characters": 9, "lines": 1, "files": [], "startedAt": 5,
                "sessionId": "harborline", "tabId": "t1", "runId": "run-7",
                "site": "https://acme.test", "isSave": false,
                "outcome": "failed", "reason": "gone", "at": 9,
            }),
        );
    }
}
