use serde_json::Value;
use tauri::AppHandle;

use super::args::{optional_text, required_text};
use super::auto_child::{reading_role_of, Peer};
use super::browser_act;
use super::protocol::{BridgeError, QueryRequest, SCOPE_MISMATCH};
use crate::browser::lend_bridge::{self, ConsoleCall, ReadCall};

const NO_SESSION: &str =
    "this turn has no session of its own, so it has no lent tab. Ask the Lead to lend one.";
const READ_LOST: &str = "the read did not finish. Read the tab again.";

#[derive(Debug, PartialEq, Eq)]
pub(super) struct Reader {
    pub(super) session: String,
    pub(super) role: String,
}

pub(super) fn session_of(peer: &Peer) -> Result<String, BridgeError> {
    peer.scope
        .as_ref()
        .and_then(|scope| scope.session_id.clone())
        .filter(|session| !session.is_empty())
        .ok_or_else(|| BridgeError::coded(SCOPE_MISMATCH, NO_SESSION))
}

fn encode<T: serde::Serialize>(value: T) -> Result<Value, BridgeError> {
    serde_json::to_value(value).map_err(|error| BridgeError::from(error.to_string()))
}

pub(super) fn reader_of(peer: &Peer) -> Result<Reader, BridgeError> {
    let role = reading_role_of(peer)?;
    let session = session_of(peer)?;
    Ok(Reader { session, role })
}

pub(super) async fn dispatch(
    app: &AppHandle,
    request: &QueryRequest,
    peer: &Peer,
) -> Result<Value, BridgeError> {
    if browser_act::is_act_verb(&request.verb) {
        return browser_act::dispatch(app, request, peer).await;
    }
    let reader = reader_of(peer)?;
    if request.verb == "tabs" {
        return encode(lend_bridge::tabs(app, &reader.session));
    }
    let tab = required_text(&request.args, "tab")?;
    if request.verb == "controls" {
        let reference = optional_text(&request.args, "ref");
        return browser_act::controls(app, &reader, &tab, request.run_id.as_deref(), reference)
            .await;
    }
    let since = optional_text(&request.args, "since");
    let run = request.run_id.clone();
    let app = app.clone();
    let is_page = request.verb == "page";
    tauri::async_runtime::spawn_blocking(move || {
        let call = ReadCall {
            session_id: &reader.session,
            tab_id: &tab,
            role: &reader.role,
            run_id: run.as_deref(),
        };
        match is_page {
            true => lend_bridge::page(&app, &call).and_then(encode),
            false => lend_bridge::console(
                &app,
                ConsoleCall {
                    read: call,
                    since: since.as_deref(),
                },
            )
            .and_then(encode),
        }
    })
    .await
    .map_err(|_| BridgeError::from(READ_LOST))?
}

#[cfg(test)]
mod tests {
    use super::super::auto_child::{refuse_caller, refuse_scope, Caller, TurnKind, TurnScope};
    use super::super::protocol::{spec_for, CALLER_UNKNOWN, CATALOG, ROLE_REFUSED, SCOPE_MISMATCH};
    use super::*;

    fn scope(session: Option<&str>) -> TurnScope {
        TurnScope {
            workspace_id: Some("harborline".to_string()),
            session_id: session.map(str::to_string),
            working_dir: None,
        }
    }

    fn peer(kind: TurnKind, role: Option<&str>, session: Option<&str>) -> Peer {
        Peer {
            caller: Caller::Turn(kind),
            scope: Some(scope(session)),
            role: role.map(str::to_string),
            turn: None,
        }
    }

    fn browser_specs() -> Vec<&'static super::super::protocol::VerbSpec> {
        CATALOG
            .iter()
            .filter(|spec| spec.provider == "browser")
            .collect()
    }

    #[test]
    fn offers_the_reads_and_the_acts_and_marks_only_the_acts_as_writes() {
        let verbs: Vec<&str> = browser_specs().iter().map(|spec| spec.verb).collect();

        assert_eq!(
            verbs,
            vec![
                "tabs", "page", "console", "controls", "click", "type", "choose", "enter",
                "scroll", "attach", "wait"
            ]
        );
        for spec in browser_specs() {
            let is_act = browser_act::is_act_verb(spec.verb);
            let expected = match is_act {
                true => super::super::protocol::Access::Write,
                false => super::super::protocol::Access::Read,
            };
            assert_eq!(spec.access, expected, "{}", spec.verb);
        }
    }

    #[test]
    fn refuses_a_caller_that_is_not_a_turn_goodboy_started() {
        for spec in browser_specs() {
            let error = refuse_caller(spec, Caller::Unknown).expect_err("refused");
            assert_eq!(error.code.as_deref(), Some(CALLER_UNKNOWN), "{}", spec.verb);
        }
        let stranger = Peer {
            caller: Caller::Unknown,
            scope: None,
            role: None,
            turn: None,
        };
        assert!(reader_of(&stranger).is_err());
    }

    #[test]
    fn reads_for_a_scout_and_a_reviewer_of_an_auto_tree() {
        for role in ["scout", "reviewer"] {
            let peer = peer(TurnKind::AutoChild, Some(role), Some("session-harborline"));

            assert_eq!(
                reader_of(&peer),
                Ok(Reader {
                    session: "session-harborline".to_string(),
                    role: role.to_string(),
                })
            );
        }
    }

    #[test]
    fn refuses_every_other_role_of_an_auto_tree() {
        for role in ["builder", "worker", "writer", "lead", "auto", "planner", ""] {
            let peer = peer(TurnKind::AutoChild, Some(role), Some("session-harborline"));

            let error = reader_of(&peer).expect_err("refused");

            assert_eq!(error.code.as_deref(), Some(ROLE_REFUSED), "{role}");
        }
        let unnamed = peer(TurnKind::AutoChild, None, Some("session-harborline"));
        assert_eq!(
            reader_of(&unnamed).expect_err("refused").code.as_deref(),
            Some(ROLE_REFUSED)
        );
    }

    #[test]
    fn refuses_a_turn_the_user_started_even_with_a_reading_role() {
        for role in [Some("scout"), Some("reviewer"), Some("auto"), None] {
            let peer = peer(TurnKind::HandStarted, role, Some("session-harborline"));

            let error = reader_of(&peer).expect_err("refused");

            assert_eq!(error.code.as_deref(), Some(ROLE_REFUSED), "{role:?}");
        }
    }

    #[test]
    fn refuses_a_turn_with_no_scope_or_no_session() {
        let no_scope = Peer {
            caller: Caller::Turn(TurnKind::AutoChild),
            scope: None,
            role: Some("scout".to_string()),
            turn: None,
        };
        assert_eq!(
            reader_of(&no_scope).expect_err("refused").code.as_deref(),
            Some(SCOPE_MISMATCH)
        );
        for session in [None, Some("")] {
            let peer = peer(TurnKind::AutoChild, Some("scout"), session);
            assert_eq!(
                reader_of(&peer).expect_err("refused").code.as_deref(),
                Some(SCOPE_MISMATCH),
                "{session:?}"
            );
        }
    }

    #[test]
    fn takes_the_session_from_the_turn_and_never_from_the_request() {
        let peer = peer(
            TurnKind::AutoChild,
            Some("scout"),
            Some("session-harborline"),
        );

        assert_eq!(
            refuse_scope(peer.scope.as_ref(), "harborline", "")
                .and_then(|()| reader_of(&peer))
                .expect("reads")
                .session,
            "session-harborline"
        );
        let other_session = refuse_scope(peer.scope.as_ref(), "harborline", "session-northwind");
        assert_eq!(
            other_session.expect_err("refused").code.as_deref(),
            Some(SCOPE_MISMATCH)
        );
        let other_workspace = refuse_scope(peer.scope.as_ref(), "northwind", "");
        assert_eq!(
            other_workspace.expect_err("refused").code.as_deref(),
            Some(SCOPE_MISMATCH)
        );
    }

    #[test]
    fn dispatches_the_browser_provider_after_the_caller_and_scope_gates_and_skips_the_connection_check(
    ) {
        let source = include_str!("dispatch.rs");
        let start = source.find("pub async fn dispatch(").expect("dispatch");
        let body = &source[start..start + source[start..].find("\n}\n").expect("end")];
        let caller = body.find("refuse_caller(").expect("caller gate");
        let scope = body.find("refuse_scope(").expect("scope gate");
        let browser = body
            .find("request.provider == \"browser\"")
            .expect("browser branch");
        let connected = body.find("is_connected(").expect("connection check");
        assert!(
            caller < scope && scope < browser && browser < connected,
            "{body}"
        );
        assert!(spec_for("browser", "page").is_some());
    }
}
