use serde_json::{json, Value};

use super::acts::Answer;
use super::controls::CONTROLS_NOTE;
use super::desk::Done;
use super::facts::FieldRead;
use super::text::{is_cut, is_masked, whole};

const NEXT: &str = "A person decides this. Run wait with this ask id and do not repeat the act.";

const NOT_AS_TYPED: &str =
    "The page holds something else than what you wrote. Look at the field before you go on, and report what it really holds.";

const NOT_READ: &str =
    "The page moved on or drew the field again, so what it holds was not read. Run controls and look before you go on, and report what is really there.";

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
        };
        assert_eq!(of_answer(&Answer::Done(finished))["state"], "done");
    }
}
