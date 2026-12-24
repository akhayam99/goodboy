use tauri::Url;

use super::desk::{DeskRefusal, Done, Opened, Planned, Resolution, Stage};
use super::facts::{parse, ActOutcome, Control, ControlRead, Verb};
use super::gate::{self, early, idle, judge, EarlyInput, JudgeInput, Judged, Refusal};
use super::never::Never;
use super::sign_in::is_sign_in_page;
use super::text::{shown, shown_block, MAX_LINE_CHARS};
use super::wire::{Ask, AskEnd, AskField, LastAct};
use crate::browser::guard::{self, AppOrigins};
use crate::browser::lend::{EndReason, TabLend};
use crate::browser::page_read::origin_of;
use crate::browser::registry::{BrowserRegistry, EndLend, LendUpdate};
use crate::query_bridge::protocol::BridgeError;
use crate::query_bridge::TurnId;
use crate::util::MessageError;

pub(crate) struct Script<'a> {
    pub(crate) op: &'a str,
    pub(crate) reference: &'a str,
    pub(crate) text: &'a str,
    pub(crate) option: &'a str,
    pub(crate) to: &'a str,
    pub(crate) expect: &'a str,
}

pub(crate) trait Page {
    fn run(&self, script: &Script<'_>) -> Result<String, MessageError>;
    fn live_url(&self) -> Option<Url>;
}

pub(crate) trait Outbox {
    fn lend_changed(&self, window_label: &str, lend: &TabLend);
    fn lends_ended(&self);
}

pub(crate) struct Env<'a> {
    pub(crate) registry: &'a BrowserRegistry,
    pub(crate) origins: &'a AppOrigins,
    pub(crate) page: &'a dyn Page,
    pub(crate) outbox: &'a dyn Outbox,
    pub(crate) now_ms: i64,
    pub(crate) ask_id: &'a dyn Fn() -> String,
}

#[derive(Clone, Debug)]
pub(crate) struct Actor {
    pub(crate) session_id: String,
    pub(crate) turn: Option<TurnId>,
    pub(crate) run_id: Option<String>,
}

pub(crate) struct Request<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) verb: Verb,
    pub(crate) reference: &'a str,
    pub(crate) text: Option<&'a str>,
    pub(crate) option: Option<&'a str>,
    pub(crate) to: Option<&'a str>,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Answer {
    Done(Done),
    Asked(String),
}

pub(crate) fn log_line(
    run_id: &str,
    session_id: &str,
    tab_id: &str,
    origin: &str,
    verb: Verb,
) -> String {
    format!(
        "[browser] lend_act run={} session={} tab={} origin={} kind={}",
        crate::browser::lend_bridge::loggable(run_id),
        crate::browser::lend_bridge::loggable(session_id),
        crate::browser::lend_bridge::loggable(tab_id),
        origin
            .chars()
            .take(128)
            .collect::<String>()
            .replace(char::is_whitespace, ""),
        verb.script_op(),
    )
}

pub(crate) fn live_origin_of(env: &Env<'_>, live: Option<&Url>) -> Option<String> {
    live.filter(|url| guard::is_web_address(url, env.origins))
        .and_then(origin_of)
}

fn run_script(env: &Env<'_>, script: &Script<'_>) -> Result<String, Refusal> {
    env.page.run(script).map_err(|_| Refusal::PageDidNotAnswer)
}

pub(crate) fn change<T>(
    env: &Env<'_>,
    tab_id: &str,
    change: impl FnOnce(&mut TabLend) -> T,
) -> Option<T> {
    let LendUpdate {
        window_label,
        lend,
        out,
    } = env.registry.update_lend(tab_id, change)?;
    env.outbox.lend_changed(&window_label, &lend);
    Some(out)
}

pub(crate) fn refuse(
    env: &Env<'_>,
    tab_id: &str,
    generation: u64,
    refusal: Refusal,
) -> BridgeError {
    if refusal == Refusal::SiteLeft {
        env.registry.end_lend_made_at(EndLend {
            tab_id,
            generation,
            reason: EndReason::Origin,
        });
        env.outbox.lends_ended();
    }
    gate::error_of(&refusal)
}

fn is_passkey_busy(env: &Env<'_>, tab_id: &str) -> bool {
    env.registry
        .facts(tab_id)
        .is_some_and(|facts| facts.is_passkey_blocked || facts.passkey_ask.is_some())
}

fn mark_sign_in(env: &Env<'_>, lend: &TabLend, is_at_sign_in: bool) {
    if lend.act.is_at_sign_in == is_at_sign_in {
        return;
    }
    change(env, &lend.tab_id, |held| {
        if held.generation == lend.generation {
            held.act.is_at_sign_in = is_at_sign_in;
        }
    });
}

fn ask_fields(control: &Control, verb: Verb) -> Vec<AskField> {
    if verb == Verb::Type {
        return Vec::new();
    }
    control
        .form
        .as_ref()
        .map(|form| {
            form.fields
                .iter()
                .map(|field| AskField {
                    label: shown(&field.label, MAX_LINE_CHARS),
                    value: shown(&field.value, MAX_LINE_CHARS),
                })
                .collect()
        })
        .unwrap_or_default()
}

fn more_fields(control: &Control, verb: Verb) -> usize {
    if verb == Verb::Type {
        return 0;
    }
    control.form.as_ref().map_or(0, |form| form.more)
}

fn same_text(left: &str, right: &str) -> bool {
    let words = |text: &str| {
        text.split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
            .to_lowercase()
    };
    words(left) == words(right)
}

fn labels_of(control: Option<&Control>) -> (String, Option<String>) {
    let Some(control) = control else {
        return (String::new(), None);
    };
    let name = shown(&control.name, MAX_LINE_CHARS);
    let visible = shown(&control.visible, MAX_LINE_CHARS);
    if visible.is_empty() || same_text(&visible, &name) {
        return (name, None);
    }
    let other = (!name.is_empty()).then_some(name);
    (visible, other)
}

fn address_of(control: Option<&Control>, verb: Verb, page_url: &str) -> Option<String> {
    let control = control?;
    let sends = control.is_submit || (verb == Verb::Enter && control.is_editable);
    if !sends {
        return None;
    }
    let action = Url::parse(&control.form.as_ref()?.action).ok()?;
    let page = Url::parse(page_url).ok()?;
    if action.path() == page.path() {
        return None;
    }
    let query = action
        .query()
        .map(|query| format!("?{query}"))
        .unwrap_or_default();
    Some(shown(&format!("{}{query}", action.path()), MAX_LINE_CHARS))
}

struct Judging<'a> {
    actor: &'a Actor,
    request: &'a Request<'a>,
    lend: &'a TabLend,
}

fn judged_of(
    env: &Env<'_>,
    Judging {
        actor,
        request,
        lend,
    }: Judging<'_>,
) -> Result<(Judged, Planned, Ask), Refusal> {
    let script = Script {
        op: "facts",
        reference: request.reference,
        text: "",
        option: "",
        to: "",
        expect: "",
    };
    let read: ControlRead = parse(&run_script(env, &script)?).ok_or(Refusal::PageDidNotAnswer)?;
    mark_sign_in(
        env,
        lend,
        is_sign_in_page(&read.page.url, read.page.has_password),
    );
    let judged = judge(JudgeInput {
        page: &read.page,
        control: read.control.as_ref(),
        verb: request.verb,
        origin: &lend.origin,
        text: request.text,
        option: request.option,
        is_passkey_busy: is_passkey_busy(env, request.tab_id),
    })?;
    let (label, also) = labels_of(read.control.as_ref());
    let planned = Planned {
        generation: lend.generation,
        turn: actor.turn,
        verb: request.verb,
        reference: request.reference.to_string(),
        bound: read.bound,
        text: judged.text.clone(),
        option: request.option.map(str::to_string),
        to: request.to.map(str::to_string),
        label: label.clone(),
        run_id: actor.run_id.clone(),
    };
    let shown_text = match request.verb {
        Verb::Type => judged.text.as_deref().map(shown_block),
        Verb::Choose => request.option.map(|option| shown(option, MAX_LINE_CHARS)),
        _ => None,
    };
    let ask = Ask {
        id: (env.ask_id)(),
        kind: request.verb,
        label,
        text: shown_text,
        asked_at: env.now_ms,
        also,
        to: address_of(read.control.as_ref(), request.verb, &read.page.url),
        fields: read
            .control
            .as_ref()
            .map(|control| ask_fields(control, request.verb))
            .unwrap_or_default(),
        more_fields: read
            .control
            .as_ref()
            .map(|control| more_fields(control, request.verb))
            .unwrap_or_default(),
    };
    Ok((judged, planned, ask))
}

pub(crate) fn act(
    env: &Env<'_>,
    actor: &Actor,
    request: Request<'_>,
) -> Result<Answer, BridgeError> {
    let lend = env.registry.lend_of(request.tab_id);
    let live = env.page.live_url();
    let live_origin = live_origin_of(env, live.as_ref());
    let generation = lend
        .as_ref()
        .map(|lend| lend.generation)
        .unwrap_or_default();
    let refused = |refusal| refuse(env, request.tab_id, generation, refusal);
    early(EarlyInput {
        lend: lend.as_ref(),
        session_id: &actor.session_id,
        state: env.registry.state_of(request.tab_id),
        live_origin: live_origin.as_deref(),
    })
    .map_err(refused)?;
    let lend = lend.ok_or_else(|| refused(Refusal::NotLent))?;
    idle(&lend).map_err(refused)?;
    let (judged, planned, ask) = judged_of(
        env,
        Judging {
            actor,
            request: &request,
            lend: &lend,
        },
    )
    .map_err(refused)?;
    if !judged.is_ask {
        return press(
            env,
            Pressing {
                actor_session: &actor.session_id,
                tab_id: request.tab_id,
                planned: &planned,
                ask_id: None,
            },
        )
        .map(Answer::Done)
        .map_err(refused);
    }
    let ask_id = ask.id.clone();
    let opened = change(env, request.tab_id, |lend| {
        lend.desk().open(Opened { ask, planned })
    });
    match opened {
        None => Err(refused(Refusal::NotLent)),
        Some(Err(DeskRefusal::Busy)) => Err(refused(Refusal::Busy)),
        Some(Err(DeskRefusal::Gone)) => Err(refused(Refusal::NotLent)),
        Some(Err(DeskRefusal::TurnEnded)) => Err(refused(Refusal::TurnEnded)),
        Some(Ok(())) => Ok(Answer::Asked(ask_id)),
    }
}

pub(crate) struct Pressing<'a> {
    pub(crate) actor_session: &'a str,
    pub(crate) tab_id: &'a str,
    pub(crate) planned: &'a Planned,
    pub(crate) ask_id: Option<&'a str>,
}

fn typed_note(planned: &Planned) -> Option<String> {
    match planned.verb {
        Verb::Type => planned
            .text
            .as_deref()
            .map(|text| shown(text, MAX_LINE_CHARS)),
        Verb::Choose => planned
            .option
            .as_deref()
            .map(|option| shown(option, MAX_LINE_CHARS)),
        _ => None,
    }
}

fn refusal_of(error: &str) -> Refusal {
    match error {
        "gone" => Refusal::Gone,
        "changed" => Refusal::Changed,
        "moved" => Refusal::Moved,
        "covered" => Refusal::Never(Never::Covered),
        "sign_in" => Refusal::SignIn,
        "not_typable" => Refusal::NotTypable,
        "not_focused" => Refusal::FocusMoved,
        "not_choosable" => Refusal::NotChoosable,
        "no_option" => Refusal::NoOption,
        _ => Refusal::PageDidNotAnswer,
    }
}

fn run_checked(env: &Env<'_>, script: &Script<'_>) -> Result<ActOutcome, Refusal> {
    let outcome: ActOutcome = parse(&run_script(env, script)?).ok_or(Refusal::PageDidNotAnswer)?;
    match outcome.error.as_deref() {
        Some(error) => Err(refusal_of(error)),
        None if !outcome.ok => Err(Refusal::PageDidNotAnswer),
        None => Ok(outcome),
    }
}

fn still_ours(
    env: &Env<'_>,
    Pressing {
        actor_session,
        tab_id,
        planned,
        ask_id,
    }: &Pressing<'_>,
) -> Result<(), Refusal> {
    let lend = env.registry.lend_of(tab_id);
    let live = env.page.live_url();
    let live_origin = live_origin_of(env, live.as_ref());
    early(EarlyInput {
        lend: lend.as_ref(),
        session_id: actor_session,
        state: env.registry.state_of(tab_id),
        live_origin: live_origin.as_deref(),
    })?;
    let lend = lend.ok_or(Refusal::NotLent)?;
    if lend.generation != planned.generation {
        return Err(Refusal::NotLent);
    }
    if planned.is_turn_over() {
        return Err(Refusal::TurnEnded);
    }
    match ask_id {
        Some(id) => {
            let is_ours = lend
                .pending
                .as_ref()
                .is_some_and(|pending| pending.id == *id && pending.stage == Stage::Pressing);
            if !is_ours {
                return Err(Refusal::NotLent);
            }
            Ok(())
        }
        None => idle(&lend),
    }
}

pub(crate) fn press(env: &Env<'_>, pressing: Pressing<'_>) -> Result<Done, Refusal> {
    let Pressing {
        actor_session,
        tab_id,
        planned,
        ask_id: _,
    } = pressing;
    let lend = env.registry.lend_of(tab_id).ok_or(Refusal::NotLent)?;
    if lend.session_id != actor_session || lend.generation != planned.generation {
        return Err(Refusal::NotLent);
    }
    if planned.is_turn_over() {
        return Err(Refusal::TurnEnded);
    }
    let navigation = env.registry.navigation_of(tab_id);
    let script_of = |op| Script {
        op,
        reference: &planned.reference,
        text: planned.text.as_deref().unwrap_or_default(),
        option: planned.option.as_deref().unwrap_or_default(),
        to: planned.to.as_deref().unwrap_or_default(),
        expect: &planned.bound,
    };
    let run = |op| {
        run_checked(env, &script_of(op)).inspect_err(|refusal| {
            if *refusal == Refusal::SignIn {
                mark_sign_in(env, &lend, true);
            }
        })
    };
    if planned.verb != Verb::Scroll {
        run("outline")?;
        still_ours(env, &pressing)?;
    }
    let outcome = run(planned.verb.script_op())?;
    log::info!(
        "{}",
        log_line(
            planned.run_id.as_deref().unwrap_or_default(),
            &lend.session_id,
            tab_id,
            &lend.origin,
            planned.verb,
        )
    );
    let live = env.page.live_url();
    if live_origin_of(env, live.as_ref()).as_deref() != Some(lend.origin.as_str()) {
        env.registry.end_lend_made_at(EndLend {
            tab_id,
            generation: lend.generation,
            reason: EndReason::Origin,
        });
        env.outbox.lends_ended();
        return Err(Refusal::SiteLeft);
    }
    let title = shown(&outcome.after.title, MAX_LINE_CHARS);
    let path = live
        .map(|url| shown(url.path(), MAX_LINE_CHARS))
        .unwrap_or_default();
    let is_changed = env.registry.navigation_of(tab_id) != navigation
        || outcome.before.url != outcome.after.url
        || outcome.before.title != outcome.after.title;
    let at = env.now_ms;
    let act = LastAct {
        at,
        kind: planned.verb,
        label: planned.label.clone(),
        text: typed_note(planned),
    };
    change(env, tab_id, |held| {
        if held.generation == planned.generation {
            held.desk().note_act(act);
        }
    });
    Ok(Done {
        title,
        path,
        is_changed,
    })
}

pub(crate) struct Answering<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) ask_id: &'a str,
    pub(crate) is_allowed: bool,
}

pub(crate) fn answer(
    env: &Env<'_>,
    Answering {
        tab_id,
        session_id,
        ask_id,
        is_allowed,
    }: Answering<'_>,
) -> Result<(), DeskRefusal> {
    let taken = change(env, tab_id, |lend| match lend.session_id == session_id {
        true => lend.desk().answer(ask_id, is_allowed),
        false => Err(DeskRefusal::Gone),
    })
    .ok_or(DeskRefusal::Gone)??;
    let Some(planned) = taken else {
        return Ok(());
    };
    let (resolution, end) = match press_asked(env, tab_id, session_id, ask_id, &planned) {
        Ok(done) => (Resolution::Done(done), None),
        Err(refusal) => {
            let end = end_of(&refusal);
            refuse(env, tab_id, planned.generation, refusal);
            (Resolution::Ended, end)
        }
    };
    change(env, tab_id, |lend| {
        if lend.generation != planned.generation {
            return;
        }
        lend.desk().resolve(ask_id, resolution);
        if let Some(end) = end {
            lend.desk().note_end(end);
        }
    });
    Ok(())
}

fn end_of(refusal: &Refusal) -> Option<AskEnd> {
    match refusal {
        Refusal::NotLent | Refusal::SiteLeft => None,
        Refusal::TurnEnded => Some(AskEnd::TurnEnded),
        Refusal::Moved => Some(AskEnd::PageMoved),
        Refusal::Changed => Some(AskEnd::PageChanged),
        Refusal::Gone => Some(AskEnd::ControlGone),
        Refusal::Never(Never::Covered) => Some(AskEnd::Covered),
        Refusal::PageDidNotAnswer => Some(AskEnd::PageSlow),
        _ => Some(AskEnd::Failed),
    }
}

fn press_asked(
    env: &Env<'_>,
    tab_id: &str,
    session_id: &str,
    ask_id: &str,
    planned: &Planned,
) -> Result<Done, Refusal> {
    let lend = env.registry.lend_of(tab_id);
    let live = env.page.live_url();
    let live_origin = live_origin_of(env, live.as_ref());
    early(EarlyInput {
        lend: lend.as_ref(),
        session_id,
        state: env.registry.state_of(tab_id),
        live_origin: live_origin.as_deref(),
    })?;
    press(
        env,
        Pressing {
            actor_session: session_id,
            tab_id,
            planned,
            ask_id: Some(ask_id),
        },
    )
}
