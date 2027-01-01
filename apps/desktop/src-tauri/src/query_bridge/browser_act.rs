use std::path::PathBuf;

use serde_json::Value;
use tauri::AppHandle;

use super::args::{is_flagged, required_text, required_texts};
use super::auto_child::{acting_role_of, Caller, Peer};
use super::browser::{session_of, Reader};
use super::dispatch::Args;
use super::protocol::{BridgeError, CALLER_UNKNOWN};
use super::session_files::roots_of;
use crate::browser::act::acts::Actor;
use crate::browser::act::facts::Verb;
use crate::browser::act::files::PickParams;
use crate::browser::act::live::{self, ActCall, ListCall, WaitCall};
use crate::browser::act::text::{AT_END, IN_PLACE_OF_ALL};

const ACT_VERBS: [&str; 7] = [
    "click", "type", "choose", "enter", "scroll", "attach", "wait",
];
const READ_LOST: &str =
    "the act did not finish. Run controls and look at the page before you try again.";

pub(super) fn is_act_verb(verb: &str) -> bool {
    ACT_VERBS.contains(&verb)
}

pub(super) fn actor_of(peer: &Peer, run_id: Option<&str>) -> Result<Actor, BridgeError> {
    if peer.caller == Caller::Unknown {
        return Err(BridgeError::coded(
            CALLER_UNKNOWN,
            "this request did not come from a turn Goodboy started. Ask from the turn's own shell.",
        ));
    }
    let session_id = session_of(peer)?;
    acting_role_of(peer)?;
    Ok(Actor {
        session_id,
        turn: peer.turn,
        run_id: run_id.map(str::to_string),
    })
}

fn raw_text(args: &Args, key: &str) -> Result<String, BridgeError> {
    args.get(key)
        .and_then(Value::as_str)
        .map(str::to_string)
        .ok_or_else(|| format!("--{key} is required").into())
}

fn place_of(args: &Args) -> Result<Option<String>, BridgeError> {
    match (is_flagged(args, "add"), is_flagged(args, "replace")) {
        (true, true) => {
            Err("use --add or --replace, not both: --add writes after what the field holds, --replace in place of it".into())
        }
        (true, false) => Ok(Some(AT_END.to_string())),
        (false, true) => Ok(Some(IN_PLACE_OF_ALL.to_string())),
        (false, false) => Ok(None),
    }
}

#[derive(Debug, PartialEq, Eq)]
pub(super) struct Aim {
    pub(super) verb: Verb,
    pub(super) reference: String,
    pub(super) text: Option<String>,
    pub(super) option: Option<String>,
    pub(super) to: Option<String>,
    pub(super) files: Vec<PathBuf>,
}

pub(super) fn aim_of(verb: &str, args: &Args) -> Result<Aim, BridgeError> {
    let word = Verb::from_word(verb).ok_or_else(|| format!("unknown browser verb: {verb}"))?;
    let mut aim = Aim {
        verb: word,
        reference: String::new(),
        text: None,
        option: None,
        to: None,
        files: Vec::new(),
    };
    match word {
        Verb::Scroll => match required_text(args, "to")?.as_str() {
            direction @ ("up" | "down") => aim.to = Some(direction.to_string()),
            reference => aim.reference = reference.to_string(),
        },
        Verb::Type => {
            aim.reference = required_text(args, "ref")?;
            aim.text = Some(raw_text(args, "text")?);
            aim.to = place_of(args)?;
        }
        Verb::Choose => {
            aim.reference = required_text(args, "ref")?;
            aim.option = Some(required_text(args, "option")?);
        }
        Verb::Attach => {
            aim.reference = required_text(args, "ref")?;
            aim.files = required_texts(args, "file")?
                .into_iter()
                .map(PathBuf::from)
                .collect();
        }
        Verb::Click | Verb::Enter => aim.reference = required_text(args, "ref")?,
    }
    Ok(aim)
}

pub(super) async fn controls(
    app: &AppHandle,
    reader: &Reader,
    tab: &str,
    run_id: Option<&str>,
    reference: Option<String>,
) -> Result<Value, BridgeError> {
    let (app, tab, session, role, run_id) = (
        app.clone(),
        tab.to_string(),
        reader.session.clone(),
        reader.role.clone(),
        run_id.map(str::to_string),
    );
    tauri::async_runtime::spawn_blocking(move || {
        live::list(
            &app,
            ListCall {
                tab_id: &tab,
                session_id: &session,
                role: &role,
                run_id: run_id.as_deref(),
                reference: reference.as_deref(),
            },
        )
    })
    .await
    .map_err(|_| BridgeError::from(READ_LOST))?
}

pub(super) async fn dispatch(
    app: &AppHandle,
    request: &super::protocol::QueryRequest,
    peer: &Peer,
) -> Result<Value, BridgeError> {
    let actor = actor_of(peer, request.run_id.as_deref())?;
    let tab = required_text(&request.args, "tab")?;
    if request.verb == "wait" {
        let ask = required_text(&request.args, "ask")?;
        return live::wait(
            app,
            WaitCall {
                tab_id: &tab,
                session_id: &actor.session_id,
                ask_id: &ask,
                turn: actor.turn,
            },
        )
        .await;
    }
    let aim = aim_of(&request.verb, &request.args)?;
    let (app, peer) = (app.clone(), peer.clone());
    tauri::async_runtime::spawn_blocking(move || {
        let roots = match aim.verb {
            Verb::Attach => Some(roots_of(&app, &peer)?),
            _ => None,
        };
        live::act(
            &app,
            ActCall {
                actor,
                tab_id: &tab,
                verb: aim.verb,
                reference: &aim.reference,
                text: aim.text.as_deref(),
                option: aim.option.as_deref(),
                to: aim.to.as_deref(),
                files: roots.as_ref().map(|roots| PickParams {
                    roots,
                    paths: &aim.files,
                }),
            },
        )
    })
    .await
    .map_err(|_| BridgeError::from(READ_LOST))?
}

#[cfg(test)]
mod tests {
    use super::super::auto_child::{TurnKind, TurnScope};
    use super::super::protocol::{spec_for, ROLE_REFUSED, SCOPE_MISMATCH};
    use super::*;

    fn peer(kind: TurnKind, role: Option<&str>, session: Option<&str>) -> Peer {
        Peer {
            caller: Caller::Turn(kind),
            scope: Some(TurnScope {
                workspace_id: Some("harborline".to_string()),
                session_id: session.map(str::to_string),
                working_dir: None,
            }),
            role: role.map(str::to_string),
            turn: None,
        }
    }

    fn args(pairs: &[(&str, &str)]) -> Args {
        pairs
            .iter()
            .map(|(key, value)| ((*key).to_string(), Value::from(*value)))
            .collect()
    }

    #[test]
    fn lets_the_scout_of_an_auto_tree_act() {
        let scout = peer(TurnKind::AutoChild, Some("scout"), Some("s1"));

        let actor = actor_of(&scout, Some("run-7")).expect("acts");

        assert_eq!(actor.session_id, "s1");
        assert_eq!(actor.run_id.as_deref(), Some("run-7"));
    }

    #[test]
    fn refuses_every_other_role_and_the_lead_and_a_hand_started_turn_with_role_refused() {
        for role in [
            "reviewer", "builder", "worker", "writer", "lead", "auto", "planner", "",
        ] {
            let other = peer(TurnKind::AutoChild, Some(role), Some("s1"));
            assert_eq!(
                actor_of(&other, None).expect_err("refused").code.as_deref(),
                Some(ROLE_REFUSED),
                "{role}"
            );
        }
        for role in [Some("scout"), Some("auto"), None] {
            let hand = peer(TurnKind::HandStarted, role, Some("s1"));
            assert_eq!(
                actor_of(&hand, None).expect_err("refused").code.as_deref(),
                Some(ROLE_REFUSED),
                "{role:?}"
            );
        }
        let unnamed = peer(TurnKind::AutoChild, None, Some("s1"));
        assert_eq!(
            actor_of(&unnamed, None)
                .expect_err("refused")
                .code
                .as_deref(),
            Some(ROLE_REFUSED)
        );
    }

    #[test]
    fn checks_that_the_turn_is_ours_then_its_session_then_its_role() {
        let stranger = Peer {
            caller: Caller::Unknown,
            scope: None,
            role: None,
            turn: None,
        };
        assert_eq!(
            actor_of(&stranger, None)
                .expect_err("refused")
                .code
                .as_deref(),
            Some(CALLER_UNKNOWN)
        );
        for session in [None, Some("")] {
            let nameless = peer(TurnKind::AutoChild, Some("reviewer"), session);
            assert_eq!(
                actor_of(&nameless, None)
                    .expect_err("refused")
                    .code
                    .as_deref(),
                Some(SCOPE_MISMATCH),
                "{session:?}"
            );
        }
    }

    #[test]
    fn takes_the_session_from_the_turn_and_never_from_the_request() {
        let scout = peer(TurnKind::AutoChild, Some("scout"), Some("s1"));
        let forged = args(&[("session", "s2"), ("tab", "t1"), ("ref", "e1")]);

        assert_eq!(actor_of(&scout, None).expect("acts").session_id, "s1");
        assert_eq!(aim_of("click", &forged).expect("aims").reference, "e1");
    }

    #[test]
    fn reads_each_verb_with_its_own_arguments() {
        let click = aim_of("click", &args(&[("ref", "e1")])).expect("click");
        let typed =
            aim_of("type", &args(&[("ref", "e2"), ("text", "  Northwind 42 ")])).expect("type");
        let chosen = aim_of("choose", &args(&[("ref", "e3"), ("option", "Paid")])).expect("choose");
        let entered = aim_of("enter", &args(&[("ref", "e4")])).expect("enter");
        let down = aim_of("scroll", &args(&[("to", "down")])).expect("scroll");
        let to_ref = aim_of("scroll", &args(&[("to", "e9")])).expect("scroll");

        assert_eq!((click.verb, click.reference.as_str()), (Verb::Click, "e1"));
        assert_eq!(typed.text.as_deref(), Some("  Northwind 42 "));
        assert_eq!(chosen.option.as_deref(), Some("Paid"));
        assert_eq!(entered.verb, Verb::Enter);
        assert_eq!(down.to.as_deref(), Some("down"));
        assert_eq!(to_ref.reference, "e9");
        assert_eq!(to_ref.to, None);
    }

    #[test]
    fn attach_reads_a_control_and_every_file_it_is_given() {
        let mut given = args(&[("ref", "e5")]);
        assert!(aim_of("attach", &given).is_err());
        given.insert(
            "file".to_string(),
            serde_json::json!(["/work/a.png", "/work/b.png"]),
        );

        let aim = aim_of("attach", &given).expect("attach");

        assert_eq!((aim.verb, aim.reference.as_str()), (Verb::Attach, "e5"));
        assert_eq!(
            aim.files,
            vec![PathBuf::from("/work/a.png"), PathBuf::from("/work/b.png")]
        );
    }

    #[test]
    fn reads_whether_typing_adds_or_replaces_and_never_both() {
        let typing = |flags: &[&str]| {
            let mut given = args(&[("ref", "e2"), ("text", "Northwind")]);
            for flag in flags {
                given.insert((*flag).to_string(), Value::from(true));
            }
            aim_of("type", &given)
        };

        assert_eq!(typing(&[]).expect("types").to, None);
        assert_eq!(typing(&["add"]).expect("types").to.as_deref(), Some("end"));
        assert_eq!(
            typing(&["replace"]).expect("types").to.as_deref(),
            Some("all")
        );
        assert!(typing(&["add", "replace"]).is_err());
    }

    #[test]
    fn refuses_a_verb_that_misses_an_argument() {
        assert!(aim_of("click", &args(&[])).is_err());
        assert!(aim_of("type", &args(&[("ref", "e1")])).is_err());
        assert!(aim_of("choose", &args(&[("ref", "e1")])).is_err());
        assert!(aim_of("scroll", &args(&[])).is_err());
        assert!(aim_of("go", &args(&[("ref", "e1")])).is_err());
    }

    #[test]
    fn has_no_verb_that_takes_an_address_and_only_attach_takes_a_path() {
        for verb in ACT_VERBS {
            let spec = spec_for("browser", verb).expect("a catalog entry");
            let names: Vec<&str> = spec.params.iter().map(|param| param.name).collect();
            assert!(!names.contains(&"url"), "{verb}");
            assert!(!names.contains(&"path"), "{verb}");
            assert_eq!(names.contains(&"file"), verb == "attach", "{verb}");
        }
        assert!(Verb::from_word("go").is_none());
    }
}
