use std::collections::{HashMap, HashSet};
use std::future::Future;
use std::sync::{Mutex, MutexGuard, OnceLock, PoisonError};
use std::time::Duration;

use serde_json::json;
use tauri::{AppHandle, Emitter};
use tokio::sync::oneshot;

use super::protocol::{Access, BridgeError, QueryRequest, TOOL_NOT_CONNECTED};

const NEED_EVENT: &str = "query-bridge://tool-need";
const DECLINED_EVENT: &str = "query-bridge://tool-need-declined";
const HOLD: Duration = Duration::from_secs(100);
const MAX_HOLDS: u8 = 4;

type Place = (String, String);

#[derive(Default)]
struct Needs {
    waiting: HashMap<String, oneshot::Sender<bool>>,
    declined: HashSet<Place>,
    late: HashMap<Place, u8>,
}

fn needs() -> MutexGuard<'static, Needs> {
    static NEEDS: OnceLock<Mutex<Needs>> = OnceLock::new();
    NEEDS
        .get_or_init(Mutex::default)
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
}

fn need_id() -> String {
    crate::util::uuid_v4()
}

#[derive(Clone, Copy)]
enum Refusal {
    Declined,
    StillWaiting,
    GaveUp,
    Writing,
}

fn refusal(provider: &str, kind: Refusal) -> BridgeError {
    let next = match kind {
        Refusal::Declined => "The person chose to go on without it. Go on with the rest, and name what you did not read.",
        Refusal::StillWaiting => "The person has a card in this chat to connect it. Run the same command again now: it waits for them.",
        Refusal::GaveUp => "The person did not connect it yet. Go on with the rest, and name what you did not read.",
        Refusal::Writing => "Nothing was sent. The person has a card in this chat to connect it, and will ask again.",
    };
    BridgeError::coded(
        TOOL_NOT_CONNECTED,
        format!("{provider} is not connected in this workspace. {next}"),
    )
}

fn late_refusal(place: &Place) -> Refusal {
    let mut held = needs();
    let count = held.late.entry(place.clone()).or_insert(0);
    *count += 1;
    if *count < MAX_HOLDS {
        return Refusal::StillWaiting;
    }
    held.late.remove(place);
    Refusal::GaveUp
}

async fn answer_within(
    receiver: oneshot::Receiver<bool>,
    id: &str,
    limit: Duration,
) -> Option<bool> {
    let answer = tokio::time::timeout(limit, receiver).await;
    needs().waiting.remove(id);
    answer.ok().and_then(Result::ok)
}

pub(super) async fn hold(
    app: &AppHandle,
    request: &QueryRequest,
    access: Access,
) -> Result<(), BridgeError> {
    let provider = request.provider.as_str();
    if request.session_id.is_empty() {
        return Err(refusal(provider, Refusal::Declined));
    }
    let place = (request.session_id.clone(), provider.to_string());
    if needs().declined.contains(&place) {
        return Err(refusal(provider, Refusal::Declined));
    }
    let id = need_id();
    let payload = json!({
        "id": id,
        "runId": request.run_id,
        "sessionId": request.session_id,
        "workspaceId": request.workspace_id,
        "tool": provider,
        "isReading": matches!(access, Access::Read),
    });
    if !matches!(access, Access::Read) {
        let _ = app.emit(NEED_EVENT, payload);
        return Err(refusal(provider, Refusal::Writing));
    }
    let (sender, receiver) = oneshot::channel::<bool>();
    needs().waiting.insert(id.clone(), sender);
    if let Err(error) = app.emit(NEED_EVENT, payload) {
        needs().waiting.remove(&id);
        return Err(error.to_string().into());
    }
    match answer_within(receiver, &id, HOLD).await {
        Some(true) => Ok(()),
        Some(false) => Err(refusal(provider, Refusal::Declined)),
        None => Err(refusal(provider, late_refusal(&place))),
    }
}

fn settle(place: Place, ids: Vec<String>, is_connected: bool) {
    let mut held = needs();
    held.late.remove(&place);
    if !is_connected {
        held.declined.insert(place);
    }
    for id in ids {
        if let Some(sender) = held.waiting.remove(&id) {
            let _ = sender.send(is_connected);
        }
    }
}

#[tauri::command]
pub async fn tool_need_answer(
    session_id: String,
    tool: String,
    ids: Vec<String>,
    is_connected: bool,
    app: AppHandle,
) -> Result<(), String> {
    let declined = json!({ "sessionId": &session_id, "tool": &tool });
    settle((session_id, tool), ids, is_connected);
    if is_connected {
        return Ok(());
    }
    app.emit(DECLINED_EVENT, declined)
        .map_err(|error| error.to_string())
}

pub(super) async fn retry_after<Run, Held, Output>(
    first: Result<Output, String>,
    is_missing: bool,
    held: Held,
    again: impl FnOnce() -> Run,
) -> Result<Output, BridgeError>
where
    Run: Future<Output = Result<Output, String>>,
    Held: Future<Output = Result<(), BridgeError>>,
{
    if !is_missing {
        return first.map_err(BridgeError::from);
    }
    held.await?;
    again().await.map_err(BridgeError::from)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn waiting(id: &str) -> oneshot::Receiver<bool> {
        let (sender, receiver) = oneshot::channel();
        needs().waiting.insert(id.to_string(), sender);
        receiver
    }

    fn answer(session: &str, ids: &[&str], is_connected: bool) {
        let ids = ids.iter().map(|id| id.to_string()).collect();
        settle((session.into(), "linear".into()), ids, is_connected);
    }

    #[test]
    fn an_answer_reaches_the_command_that_waits_and_only_once() {
        tauri::async_runtime::block_on(async {
            let receiver = waiting("need-answer");
            answer("session-answer", &["need-answer", "need-unknown"], true);
            answer("session-answer", &["need-answer"], true);

            let reply = answer_within(receiver, "need-answer", Duration::from_secs(1)).await;

            assert_eq!(reply, Some(true));
            assert!(!needs()
                .declined
                .contains(&("session-answer".into(), "linear".into())));
        });
    }

    #[test]
    fn a_person_who_goes_on_without_it_is_not_asked_again_in_that_session() {
        tauri::async_runtime::block_on(async {
            let receiver = waiting("need-no");
            answer("session-no", &["need-no"], false);

            assert_eq!(
                answer_within(receiver, "need-no", Duration::from_secs(1)).await,
                Some(false)
            );
            let held = needs();
            assert!(held
                .declined
                .contains(&("session-no".into(), "linear".into())));
            assert!(!held
                .declined
                .contains(&("session-other".into(), "linear".into())));
        });
    }

    #[test]
    fn nobody_answers_and_the_command_ends_by_itself() {
        tauri::async_runtime::block_on(async {
            let receiver = waiting("need-late");

            let reply = answer_within(receiver, "need-late", Duration::from_millis(20)).await;

            assert_eq!(reply, None);
            assert!(!needs().waiting.contains_key("need-late"));
        });
    }

    #[test]
    fn an_agent_waits_a_few_times_and_then_goes_on() {
        let place: Place = ("session-long".into(), "linear".into());
        let kinds: Vec<bool> = (0..MAX_HOLDS)
            .map(|_| matches!(late_refusal(&place), Refusal::StillWaiting))
            .collect();

        assert_eq!(kinds, vec![true, true, true, false]);
        assert!(matches!(late_refusal(&place), Refusal::StillWaiting));
    }

    #[test]
    fn the_read_goes_on_after_the_answer_and_never_without_it() {
        tauri::async_runtime::block_on(async {
            let missing = || Err::<&str, String>("not connected".into());
            let read = retry_after(missing(), true, async { Ok(()) }, || async {
                Ok("HBL-412")
            });
            assert_eq!(read.await.ok(), Some("HBL-412"));

            let refused = retry_after(
                missing(),
                true,
                async { Err(refusal("linear", Refusal::Declined)) },
                || async { panic!("read without an account") },
            );
            let error = refused.await.expect_err("no account");
            assert_eq!(error.code.as_deref(), Some(TOOL_NOT_CONNECTED));

            let other = retry_after(
                Err::<&str, String>("HBL-1 not found".into()),
                false,
                async { panic!("asked for an account that is there") },
                || async { panic!("read twice") },
            );
            assert_eq!(
                other.await.expect_err("not found").message,
                "HBL-1 not found"
            );
        });
    }
}
