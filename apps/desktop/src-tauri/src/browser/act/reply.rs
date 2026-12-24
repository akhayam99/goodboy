use serde_json::{json, Value};

use super::acts::Answer;
use super::desk::Done;

const NEXT: &str = "A person decides this. Run wait with this ask id and do not repeat the act.";

pub(crate) fn done(done: &Done) -> Value {
    json!({
        "state": "done",
        "title": done.title,
        "path": done.path,
        "changed": done.is_changed,
    })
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
        });

        assert_eq!(
            value,
            json!({ "state": "done", "title": "Orders", "path": "/orders", "changed": true })
        );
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
        };
        assert_eq!(of_answer(&Answer::Done(finished))["state"], "done");
    }
}
