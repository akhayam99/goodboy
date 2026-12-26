use std::collections::{BTreeSet, HashMap, HashSet};
use std::future::Future;
use std::sync::{Mutex, MutexGuard, OnceLock, PoisonError};
use std::time::Duration;

use serde_json::{json, Value};
use tauri::{AppHandle, Emitter};
use tokio::sync::oneshot;

use super::protocol::{Access, BridgeError, QueryRequest, TOOL_NOT_CONNECTED};

const NEED_EVENT: &str = "query-bridge://tool-need";
const SETTLED_EVENT: &str = "query-bridge://tool-need-settled";
const MAX_HOLDS: u8 = 4;
const PATIENCE: Patience = Patience {
    hold: Duration::from_secs(100),
    grace: Duration::from_secs(30),
};

type Place = (String, String);

#[derive(Clone, Copy)]
struct Patience {
    hold: Duration,
    grace: Duration,
}

#[derive(Default)]
struct Needs {
    waiting: HashMap<String, (Place, oneshot::Sender<bool>)>,
    declined: HashSet<Place>,
    late: HashMap<Place, u8>,
    expired: HashMap<Place, Vec<String>>,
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

fn register(place: &Place, id: &str) -> Option<oneshot::Receiver<bool>> {
    let mut held = needs();
    if held.declined.contains(place) {
        return None;
    }
    let (sender, receiver) = oneshot::channel::<bool>();
    held.waiting.insert(id.to_string(), (place.clone(), sender));
    Some(receiver)
}

fn is_declined(place: &Place) -> bool {
    needs().declined.contains(place)
}

fn is_waiting(id: &str) -> bool {
    needs().waiting.contains_key(id)
}

fn take_expired(place: &Place) -> Vec<String> {
    needs().expired.remove(place).unwrap_or_default()
}

fn forget_expired(place: &Place, id: &str) -> bool {
    let mut held = needs();
    let Some(ids) = held.expired.get_mut(place) else {
        return false;
    };
    let before = ids.len();
    ids.retain(|known| known != id);
    let is_found = ids.len() < before;
    if ids.is_empty() {
        held.expired.remove(place);
    }
    is_found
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
        Refusal::Declined => "The person chose to go on without it. Go on with the rest, and name what is missing.",
        Refusal::StillWaiting => "The person has a card in this chat to connect it. Run the same command again now: it waits for them.",
        Refusal::GaveUp => "The person did not connect it yet. Go on with the rest, and name what is missing.",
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
    mut receiver: oneshot::Receiver<bool>,
    id: &str,
    limit: Duration,
) -> Option<bool> {
    if let Ok(answer) = tokio::time::timeout(limit, &mut receiver).await {
        return answer.ok();
    }
    if needs().waiting.remove(id).is_some() {
        return None;
    }
    receiver.try_recv().ok()
}

async fn hold_with<Emit>(
    request: &QueryRequest,
    access: Access,
    patience: Patience,
    emit: Emit,
) -> Result<(), BridgeError>
where
    Emit: Fn(&'static str, Value) -> Result<(), String> + Clone + Send + 'static,
{
    let provider = request.provider.as_str();
    let place = (request.session_id.clone(), provider.to_string());
    if request.session_id.is_empty() || is_declined(&place) {
        return Err(refusal(provider, Refusal::Declined));
    }
    let id = need_id();
    let is_reading = matches!(access, Access::Read);
    let need = json!({
        "id": id,
        "runId": request.run_id,
        "sessionId": request.session_id,
        "workspaceId": request.workspace_id,
        "tool": provider,
        "isReading": is_reading,
    });
    if !is_reading {
        let _ = emit(NEED_EVENT, need);
        return Err(refusal(provider, Refusal::Writing));
    }
    let settled = |ids: Vec<String>| emit(SETTLED_EVENT, json!({ "ids": ids }));
    let Some(receiver) = register(&place, &id) else {
        return Err(refusal(provider, Refusal::Declined));
    };
    if let Err(error) = emit(NEED_EVENT, need) {
        needs().waiting.remove(&id);
        return Err(error.into());
    }
    let mut gone = take_expired(&place);
    if !is_waiting(&id) {
        gone.push(id.clone());
    }
    if !gone.is_empty() {
        let _ = settled(gone);
    }
    match answer_within(receiver, &id, patience.hold).await {
        Some(true) => return Ok(()),
        Some(false) => return Err(refusal(provider, Refusal::Declined)),
        None => {}
    }
    let refused = late_refusal(&place);
    if !matches!(refused, Refusal::StillWaiting) {
        let _ = settled(vec![id]);
        return Err(refusal(provider, refused));
    }
    needs()
        .expired
        .entry(place.clone())
        .or_default()
        .push(id.clone());
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(patience.grace).await;
        if forget_expired(&place, &id) {
            let _ = emit(SETTLED_EVENT, json!({ "ids": [id] }));
        }
    });
    Err(refusal(provider, refused))
}

pub(super) async fn hold(
    app: &AppHandle,
    request: &QueryRequest,
    access: Access,
) -> Result<(), BridgeError> {
    let app = app.clone();
    hold_with(request, access, PATIENCE, move |event, payload| {
        app.emit(event, payload).map_err(|error| error.to_string())
    })
    .await
}

fn settle(place: Place, ids: Vec<String>, is_connected: bool) -> Vec<String> {
    let mut held = needs();
    held.late.remove(&place);
    let mut settled: BTreeSet<String> = ids.into_iter().collect();
    settled.extend(held.expired.remove(&place).unwrap_or_default());
    settled.extend(
        held.waiting
            .iter()
            .filter(|(_, (waiting, _))| *waiting == place)
            .map(|(id, _)| id.clone()),
    );
    if !is_connected {
        held.declined.insert(place);
    }
    for id in &settled {
        if let Some((_, sender)) = held.waiting.remove(id) {
            let _ = sender.send(is_connected);
        }
    }
    settled.into_iter().collect()
}

#[tauri::command]
pub async fn tool_need_answer(
    session_id: String,
    tool: String,
    ids: Vec<String>,
    is_connected: bool,
    app: AppHandle,
) -> Result<Vec<String>, String> {
    let settled = settle((session_id, tool), ids, is_connected);
    app.emit(SETTLED_EVENT, json!({ "ids": &settled }))
        .map_err(|error| error.to_string())?;
    Ok(settled)
}

pub(super) async fn refuse_write<Output>(
    first: Result<Output, String>,
    missing: &str,
    held: impl Future<Output = Result<(), BridgeError>>,
) -> Result<Output, BridgeError> {
    match first {
        Err(error) if error == missing => {
            held.await?;
            Err(error.into())
        }
        other => other.map_err(BridgeError::from),
    }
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
    use std::sync::Arc;

    use super::*;

    const SHORT: Patience = Patience {
        hold: Duration::from_millis(40),
        grace: Duration::from_millis(40),
    };

    type Heard = Arc<Mutex<Vec<(&'static str, Value)>>>;

    fn waiting(session: &str, id: &str) -> oneshot::Receiver<bool> {
        register(&(session.into(), "linear".into()), id).expect("not declined")
    }

    fn request(session: &str) -> QueryRequest {
        serde_json::from_value(json!({
            "workspace_id": "harborline",
            "session_id": session,
            "provider": "linear",
            "verb": "issue",
        }))
        .expect("a request")
    }

    fn hearing(
        heard: &Heard,
    ) -> impl Fn(&'static str, Value) -> Result<(), String> + Clone + Send + 'static {
        let heard = heard.clone();
        move |event, payload| {
            heard.lock().expect("heard").push((event, payload));
            Ok(())
        }
    }

    fn ids_of(heard: &Heard, event: &str) -> Vec<String> {
        heard
            .lock()
            .expect("heard")
            .iter()
            .filter(|(name, _)| *name == event)
            .flat_map(|(_, payload)| match payload.get("ids") {
                Some(Value::Array(ids)) => ids.clone(),
                _ => vec![payload["id"].clone()],
            })
            .filter_map(|id| id.as_str().map(str::to_string))
            .collect()
    }

    fn answer(session: &str, ids: &[&str], is_connected: bool) {
        let ids = ids.iter().map(|id| id.to_string()).collect();
        settle((session.into(), "linear".into()), ids, is_connected);
    }

    #[test]
    fn an_answer_reaches_the_command_that_waits_and_only_once() {
        tauri::async_runtime::block_on(async {
            let receiver = waiting("session-answer", "need-answer");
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
            let receiver = waiting("session-no", "need-no");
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
            let receiver = waiting("session-late", "need-late");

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
    fn a_no_answers_every_read_of_its_session_even_one_the_window_did_not_know() {
        tauri::async_runtime::block_on(async {
            let known = waiting("session-race", "race-known");
            let unknown = waiting("session-race", "race-unknown");
            let other = waiting("session-race-other", "race-other");

            let settled = settle(
                ("session-race".into(), "linear".into()),
                vec!["race-known".into()],
                false,
            );

            assert_eq!(settled, vec!["race-known", "race-unknown"]);
            assert_eq!(known.await, Ok(false));
            assert_eq!(unknown.await, Ok(false));
            assert!(is_waiting("race-other"));
            assert!(register(&("session-race".into(), "linear".into()), "race-after").is_none());
            drop(other);
            needs().waiting.remove("race-other");
        });
    }

    #[test]
    fn a_no_that_lands_while_the_card_is_on_its_way_takes_the_card_back() {
        tauri::async_runtime::block_on(async {
            let heard = Heard::default();
            let hear = hearing(&heard);
            let emit = move |event: &'static str, payload: Value| {
                if event == NEED_EVENT {
                    settle(("session-cross".into(), "linear".into()), Vec::new(), false);
                }
                hear(event, payload)
            };

            let held = hold_with(&request("session-cross"), Access::Read, SHORT, emit).await;

            assert_eq!(
                held.expect_err("declined").code.as_deref(),
                Some(TOOL_NOT_CONNECTED)
            );
            assert_eq!(ids_of(&heard, NEED_EVENT), ids_of(&heard, SETTLED_EVENT));
        });
    }

    #[test]
    fn every_window_hears_when_a_read_that_ran_out_does_not_come_back() {
        tauri::async_runtime::block_on(async {
            let heard = Heard::default();
            let asked = request("session-gone");

            let held = hold_with(&asked, Access::Read, SHORT, hearing(&heard)).await;

            assert!(held
                .expect_err("late")
                .message
                .contains("Run the same command"));
            assert!(ids_of(&heard, SETTLED_EVENT).is_empty());
            tokio::time::sleep(SHORT.grace * 5).await;
            assert_eq!(ids_of(&heard, SETTLED_EVENT), ids_of(&heard, NEED_EVENT));
        });
    }

    #[test]
    fn a_read_that_comes_back_replaces_its_old_id_after_the_new_one() {
        tauri::async_runtime::block_on(async {
            let heard = Heard::default();
            let asked = request("session-again");
            let slow = Patience {
                grace: Duration::from_secs(5),
                ..SHORT
            };
            let _ = hold_with(&asked, Access::Read, slow, hearing(&heard)).await;
            let _ = hold_with(&asked, Access::Read, slow, hearing(&heard)).await;

            let events: Vec<&str> = heard
                .lock()
                .expect("heard")
                .iter()
                .map(|(name, _)| *name)
                .collect();
            assert_eq!(events, vec![NEED_EVENT, NEED_EVENT, SETTLED_EVENT]);
            assert_eq!(
                ids_of(&heard, SETTLED_EVENT)[0],
                ids_of(&heard, NEED_EVENT)[0]
            );
        });
    }

    #[test]
    fn a_write_shows_the_card_and_never_waits_nor_runs_again() {
        tauri::async_runtime::block_on(async {
            let heard = Heard::default();
            let asked = request("session-write");
            let held = hold_with(&asked, Access::Write, PATIENCE, hearing(&heard));

            let refused = refuse_write(
                Err::<Value, String>("no account".into()),
                "no account",
                held,
            )
            .await;

            let error = refused.expect_err("no account");
            assert_eq!(error.code.as_deref(), Some(TOOL_NOT_CONNECTED));
            assert!(error.message.contains("Nothing was sent"));
            assert_eq!(heard.lock().expect("heard")[0].1["isReading"], false);

            let other = refuse_write(Err::<Value, String>("422".into()), "no account", async {
                panic!("asked for an account that is there")
            });
            assert_eq!(other.await.expect_err("422").message, "422");
        });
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
