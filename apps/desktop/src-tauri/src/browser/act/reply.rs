use serde_json::{json, Value};

use super::acts::Answer;
use super::controls::CONTROLS_NOTE;
use super::desk::Done;
use super::facts::FieldRead;
use super::landing::{Landing, Trouble};
use super::text::{is_cut, is_masked, whole};

const NEXT: &str = "A person decides this. Run wait with this ask id and do not repeat the act.";

const NOT_AS_TYPED: &str =
    "The page holds something else than what you wrote. Look at the field before you go on, and report what it really holds.";

const NOT_READ: &str =
    "The page moved on or drew the field again, so what it holds was not read. Run controls and look before you go on, and report what is really there.";

const NOT_SHOWN: &str =
    "The page took the files and shows no name of them. Look at it before you save.";

const STILL_UPLOADING: &str =
    "Do not attach them again and do not sleep. Go on with what needs no file, then look with controls before you save.";

const NOT_ATTACHED: &str =
    "The files are not in the page. Do not hand the same files over again here. If an unfinished upload mark is left in a text field, leave it out when you save, and say in your report what happened.";

const NOT_TAKEN_UP: &str =
    "The hidden file field of the page holds the files, and nothing on the page shows that it took them. It may still have sent them without a word, and a form of its own sends them when it is saved. Do not hand the same files over again here. Look with page and controls, and say in your report what you found.";

fn why_of(trouble: &Trouble) -> String {
    match trouble {
        Trouble::Failed(sent) => match sent.status {
            None | Some(0) => format!("{} got no answer", sent.what),
            Some(status) => format!("{} answered {status}", sent.what),
        },
        Trouble::NoAnswer(sent) => format!("{} never answered", sent.what),
        Trouble::LeftAlone => {
            "the page still says it is uploading, and no request of it is running".to_string()
        }
        Trouble::Ignored => {
            "the page did not react to the files, and nothing on it shows them".to_string()
        }
        Trouble::Said(message) => format!("the page says: {message}"),
    }
}

fn tell_landing(value: &mut Value, landing: &Landing) {
    let (state, why, next) = match landing {
        Landing::Attached { is_shown: true } => ("attached", None, None),
        Landing::Attached { is_shown: false } => ("attached", None, Some(NOT_SHOWN)),
        Landing::Uploading(sent) => (
            "uploading",
            sent.as_ref()
                .map(|sent| format!("{} is still running", sent.what)),
            Some(STILL_UPLOADING),
        ),
        Landing::Stuck(Trouble::Ignored) => {
            ("stuck", Some(why_of(&Trouble::Ignored)), Some(NOT_TAKEN_UP))
        }
        Landing::Stuck(trouble) => ("stuck", Some(why_of(trouble)), Some(NOT_ATTACHED)),
    };
    value["state"] = Value::from(state);
    if let Some(why) = why {
        value["note"] = Value::from(CONTROLS_NOTE);
        value["why"] = Value::from(why);
    }
    if let Some(next) = next {
        value["next"] = Value::from(next);
    }
}

fn field_of(field: &FieldRead) -> Value {
    let mut value = json!({
        "note": CONTROLS_NOTE,
        "holds": whole(&field.text),
        "characters": field.characters,
        "isCut": is_cut(&field.text, field.characters, true),
        "isAsTyped": field.is_as_typed,
        "isMasked": is_masked(&field.text),
    });
    if !field.is_as_typed {
        value["next"] = Value::from(NOT_AS_TYPED);
    }
    value
}

pub(crate) fn done(done: &Done) -> Value {
    let mut value = json!({
        "state": "done",
        "title": done.title,
        "path": done.path,
        "changed": done.is_changed,
    });
    if let Some(field) = &done.field {
        value["field"] = field_of(field);
    }
    if done.is_unread {
        value["next"] = Value::from(NOT_READ);
    }
    if let Some(landing) = &done.landing {
        tell_landing(&mut value, landing);
    }
    value
}

pub(crate) fn asked(ask_id: &str) -> Value {
    json!({ "state": "asked", "ask": ask_id, "next": NEXT })
}

pub(crate) fn refused() -> Value {
    json!({ "state": "refused" })
}

pub(crate) fn ended() -> Value {
    json!({ "state": "ended" })
}

pub(crate) fn of_answer(answer: &Answer) -> Value {
    match answer {
        Answer::Done(finished) => done(finished),
        Answer::Asked(ask_id) => asked(ask_id),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn says_done_with_the_title_the_path_and_whether_the_page_changed() {
        let value = done(&Done {
            title: "Orders".into(),
            path: "/orders".into(),
            is_changed: true,
            field: None,
            is_unread: false,
            landing: None,
        });

        assert_eq!(
            value,
            json!({ "state": "done", "title": "Orders", "path": "/orders", "changed": true })
        );
    }

    #[test]
    fn says_what_the_field_holds_now_and_never_a_secret() {
        let field = |text: &str, is_as_typed| {
            done(&Done {
                title: "Orders".into(),
                path: "/orders".into(),
                is_changed: false,
                field: Some(FieldRead {
                    text: text.into(),
                    characters: text.chars().count(),
                    is_as_typed,
                }),
                is_unread: false,
                landing: None,
            })["field"]
                .clone()
        };

        let same = field("First line\nSecond line", true);
        assert_eq!(same["holds"], "First line\nSecond line");
        assert_eq!(same["characters"], 22);
        assert_eq!(same["isAsTyped"], true);
        assert_eq!(same["isCut"], false);
        assert!(same.get("next").is_none());

        let other = field("password: hunter2hunter2", false);
        assert!(!other["holds"].as_str().expect("a text").contains("hunter2"));
        assert!(other["next"]
            .as_str()
            .expect("a next step")
            .contains("Look"));
    }

    #[test]
    fn says_so_when_the_field_was_not_read_back() {
        let value = done(&Done {
            title: "Orders".into(),
            path: "/orders".into(),
            is_changed: true,
            field: None,
            is_unread: true,
            landing: None,
        });

        assert!(value.get("field").is_none());
        assert!(value["next"].as_str().expect("a next").contains("controls"));
    }

    #[test]
    fn says_asked_and_tells_the_agent_to_wait_and_never_to_repeat() {
        let value = asked("ask-1");

        assert_eq!(value["state"], "asked");
        assert_eq!(value["ask"], "ask-1");
        let next = value["next"].as_str().expect("a next step");
        assert!(next.contains("wait"));
        assert!(next.contains("do not repeat"));
    }

    #[test]
    fn says_refused_and_ended_in_one_word() {
        assert_eq!(refused(), json!({ "state": "refused" }));
        assert_eq!(ended(), json!({ "state": "ended" }));
    }

    #[test]
    fn answers_an_act_with_done_or_asked() {
        assert_eq!(of_answer(&Answer::Asked("a1".into()))["state"], "asked");
        let finished = Done {
            title: String::new(),
            path: String::new(),
            is_changed: false,
            field: None,
            is_unread: false,
            landing: None,
        };
        assert_eq!(of_answer(&Answer::Done(finished))["state"], "done");
    }
}
