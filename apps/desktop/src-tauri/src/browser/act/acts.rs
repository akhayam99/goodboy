use std::path::PathBuf;
use std::time::{Duration, Instant};

use tauri::Url;

use super::attach::{self, picked_names, Aimed, Aiming, Sending, Settling};
use super::carried::{labels_of, pressed_through, sender_of};
use super::desk::{DeskRefusal, Done, Opened, Planned, Resolution, Stage};
use super::facts::{parse, ActOutcome, Control, ControlRead, Verb};
use super::files::Way;
use super::gate::{self, early, idle, judge, EarlyInput, JudgeInput, Judged, Refusal};
use super::grant::Picking;
use super::landing::Landing;
use super::never::{origin_of_text, Never};
use super::sign_in::is_sign_in_page;
use super::step::{
    is_saving, landing_reason_of, reason_of, step_of, StepNote, StepNow, StepOutcome, StepParams,
    StepReason,
};
use super::text::{shown, shown_block, IN_PLACE_OF_ALL, MAX_LINE_CHARS};
use super::traffic::Traffic;
use super::wire::{Ask, AskEnd, AskField, LastAct};
use crate::browser::guard::{self, AppOrigins};
use crate::browser::lend::TabLend;
use crate::browser::page_read::origin_of;
use crate::browser::registry::{BrowserRegistry, LendUpdate, TabState};
use crate::platform::web_chooser::Chosen;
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
    pub(crate) site: &'a str,
    pub(crate) is_asked: bool,
    pub(crate) is_page_read: bool,
}

pub(crate) trait Page {
    fn run(&self, script: &Script<'_>) -> Result<String, MessageError>;
    fn live_url(&self) -> Option<Url>;
    fn is_loading(&self) -> bool;
    fn rest(&self, step: Duration);
    fn offer_files(&self, _paths: Vec<PathBuf>, _site: &str) -> bool {
        false
    }
    fn hold_back_chooser(&self) {}
    fn chosen(&self) -> Chosen {
        Chosen::NotOpened
    }
    fn end_offer(&self) -> Chosen {
        Chosen::NotOpened
    }
    fn traffic(&self) -> Traffic {
        Traffic::default()
    }
}

pub(crate) trait Outbox {
    fn lend_changed(&self, window_label: &str, lend: &TabLend);
    fn step_over(&self, window_label: &str, note: &StepNote);
}

pub(crate) struct Env<'a> {
    pub(crate) registry: &'a BrowserRegistry,
    pub(crate) origins: &'a AppOrigins,
    pub(crate) page: &'a dyn Page,
    pub(crate) outbox: &'a dyn Outbox,
    pub(crate) now_ms: i64,
    pub(crate) ask_id: &'a dyn Fn() -> String,
    pub(crate) step_id: &'a dyn Fn() -> String,
    pub(crate) begun: Instant,
}

impl Env<'_> {
    fn clock_ms(&self) -> i64 {
        let passed = i64::try_from(self.begun.elapsed().as_millis()).unwrap_or_default();
        self.now_ms.saturating_add(passed)
    }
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
    pub(crate) files: Option<Picking<'a>>,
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

fn open_ask(env: &Env<'_>, tab_id: &str, opened: Opened) -> Result<(), Refusal> {
    let Some(update) = env
        .registry
        .update_live_lend(tab_id, |lend| lend.desk().open(opened))
    else {
        return match env.registry.state_of(tab_id) {
            Some(TabState::Asleep) => Err(Refusal::Asleep),
            _ => Err(Refusal::NotLent),
        };
    };
    env.outbox.lend_changed(&update.window_label, &update.lend);
    update.out.map_err(|refusal| match refusal {
        DeskRefusal::Busy => Refusal::Busy,
        DeskRefusal::Gone => Refusal::NotLent,
        DeskRefusal::TurnEnded => Refusal::TurnEnded,
        DeskRefusal::Away => Refusal::SiteLeft,
    })
}

fn is_passkey_busy(env: &Env<'_>, tab_id: &str) -> bool {
    env.registry
        .facts(tab_id)
        .is_some_and(|facts| facts.is_passkey_blocked || facts.passkey_ask.is_some())
}

pub(super) fn mark_sign_in(env: &Env<'_>, lend: &TabLend, is_at_sign_in: bool) {
    if lend.act.is_at_sign_in == is_at_sign_in {
        return;
    }
    change(env, &lend.tab_id, |held| {
        if held.generation == lend.generation {
            held.act.set_at_sign_in(is_at_sign_in);
        }
    });
}

fn ask_fields(control: &Control, verb: Verb) -> Vec<AskField> {
    if matches!(verb, Verb::Type | Verb::Attach) {
        return Vec::new();
    }
    sender_of(control, verb)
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
    if matches!(verb, Verb::Type | Verb::Attach) {
        return 0;
    }
    sender_of(control, verb)
        .form
        .as_ref()
        .map_or(0, |form| form.more)
}

fn place_in_site(url: &Url) -> String {
    let query = url
        .query()
        .map(|query| format!("?{query}"))
        .unwrap_or_default();
    let route = url
        .fragment()
        .filter(|fragment| fragment.trim_start_matches('!').starts_with('/'))
        .map(|fragment| format!("#{fragment}"))
        .unwrap_or_default();
    format!("{}{query}{route}", url.path())
}

fn link_address_of(control: &Control, verb: Verb, page_url: &str) -> Option<String> {
    let link = std::iter::once(control)
        .chain(pressed_through(control, verb))
        .find(|one| !one.href.is_empty())?;
    let there = place_in_site(&Url::parse(&link.href).ok()?);
    let here = place_in_site(&Url::parse(page_url).ok()?);
    (there != here).then(|| shown(&there, MAX_LINE_CHARS))
}

fn address_of(control: Option<&Control>, verb: Verb, page_url: &str) -> Option<String> {
    let pressed = control.filter(|_| verb != Verb::Attach)?;
    let control = sender_of(pressed, verb);
    let sends = control.is_submit || (verb == Verb::Enter && control.is_editable);
    if !sends {
        return link_address_of(pressed, verb, page_url);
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

fn read_control(
    env: &Env<'_>,
    request: &Request<'_>,
    lend: &TabLend,
) -> Result<ControlRead, Refusal> {
    let script = Script {
        op: "facts",
        reference: request.reference,
        text: request.text.unwrap_or_default(),
        option: request.option.unwrap_or_default(),
        to: request.to.unwrap_or_default(),
        expect: match request.verb {
            Verb::Attach => "attach",
            _ => "",
        },
        site: &lend.origin,
        is_asked: false,
        is_page_read: lend.is_covered && matches!(request.verb, Verb::Click | Verb::Enter),
    };
    let read: ControlRead = parse(&run_script(env, &script)?).ok_or(Refusal::PageDidNotAnswer)?;
    if origin_of_text(&read.page.url).as_deref() != Some(lend.origin.as_str()) {
        return Err(Refusal::SiteLeft);
    }
    mark_sign_in(
        env,
        lend,
        is_sign_in_page(&read.page.url, read.page.has_password),
    );
    Ok(read)
}

pub(super) fn read_again(
    env: &Env<'_>,
    lend: &TabLend,
    reference: &str,
) -> Result<ControlRead, Refusal> {
    let request = Request {
        tab_id: &lend.tab_id,
        verb: Verb::Click,
        reference,
        text: None,
        option: None,
        to: None,
        files: None,
    };
    read_control(env, &request, lend)
}

struct Judging<'a> {
    actor: &'a Actor,
    request: &'a Request<'a>,
    lend: &'a TabLend,
    read: &'a ControlRead,
}

fn judged_of(
    env: &Env<'_>,
    Judging {
        actor,
        request,
        lend,
        read,
    }: Judging<'_>,
) -> Result<(Judged, Planned, Ask), Refusal> {
    let judged = judge(JudgeInput {
        page: &read.page,
        control: read.control.as_ref(),
        verb: request.verb,
        origin: &lend.origin,
        text: request.text,
        option: request.option,
        to: request.to,
        typed_before: lend.typed,
        is_covered: lend.is_covered,
        is_passkey_busy: is_passkey_busy(env, request.tab_id),
    })?;
    let (label, also) = labels_of(read.control.as_ref(), request.verb);
    let aimed = attach::aim(
        env,
        Aiming {
            request,
            lend,
            read,
        },
    )?;
    let step = step_for(env, request, read.control.as_ref());
    let mut planned = Planned {
        generation: lend.generation,
        turn: actor.turn,
        verb: request.verb,
        reference: request.reference.to_string(),
        bound: read.bound.clone(),
        text: judged.text.clone(),
        unasked: judged.unasked,
        option: request.option.map(str::to_string),
        to: request.to.map(str::to_string),
        label: label.clone(),
        run_id: actor.run_id.clone(),
        step,
        is_save: read
            .control
            .as_ref()
            .is_some_and(|control| is_saving(sender_of(control, request.verb), request.verb)),
        is_covered: lend.is_covered,
        is_page_read: judged.is_page_read,
        files: None,
    };
    let file_text = aimed.as_ref().map(Aimed::question_text);
    if let Some(aimed) = aimed {
        aimed.fill(&mut planned);
    }
    let shown_text = match request.verb {
        Verb::Attach => file_text,
        Verb::Type => judged.text.as_deref().map(shown_block),
        Verb::Choose => read
            .control
            .as_ref()
            .map(|control| shown(&control.picks, MAX_LINE_CHARS)),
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
        is_replacing: request.verb == Verb::Type && request.to == Some(IN_PLACE_OF_ALL),
        because: judged.because.clone(),
    };
    Ok((judged, planned, ask))
}

fn step_for(env: &Env<'_>, request: &Request<'_>, control: Option<&Control>) -> StepNow {
    step_of(StepParams {
        step_id: (env.step_id)(),
        verb: request.verb,
        control,
        label: &labels_of(control, request.verb).0,
        text: request.text,
        option: request.option,
        to: request.to,
        files: request.files.map(picked_names).unwrap_or_default(),
        now_ms: env.now_ms,
    })
}

struct Over<'a> {
    lend: &'a TabLend,
    step: StepNow,
    run_id: Option<String>,
    is_save: bool,
    outcome: StepOutcome,
    reason: Option<StepReason>,
}

fn step_over(env: &Env<'_>, over: Over<'_>) {
    let tab_id = &over.lend.tab_id;
    let is_ours = |held: &TabLend| held.generation == over.lend.generation;
    let is_shown = env
        .registry
        .lend_of(tab_id)
        .is_some_and(|held| is_ours(&held) && held.act.now.is_some());
    if is_shown {
        change(env, tab_id, |held| {
            if is_ours(held) {
                held.act.now = None;
            }
        });
    }
    let Some(window_label) = env.registry.window_of(tab_id) else {
        return;
    };
    env.outbox.step_over(
        &window_label,
        &StepNote {
            step: over.step,
            session_id: over.lend.session_id.clone(),
            tab_id: tab_id.clone(),
            run_id: over.run_id,
            site: over.lend.origin.clone(),
            is_save: over.is_save,
            outcome: over.outcome,
            reason: over.reason,
            at: env.clock_ms(),
        },
    );
}

fn over_of<'a>(lend: &'a TabLend, planned: &Planned, pressed: &Result<Done, Refusal>) -> Over<'a> {
    let unsure = pressed
        .as_ref()
        .ok()
        .and_then(|done| landing_reason_of(done.landing.as_ref()?));
    let (outcome, reason) = match pressed {
        Ok(_) if unsure.is_some() => (StepOutcome::Failed, unsure),
        Ok(_) | Err(Refusal::WentAway) => (StepOutcome::Done, None),
        Err(Refusal::NotLent | Refusal::TurnEnded | Refusal::Asleep) => (StepOutcome::Ended, None),
        Err(refusal) => (StepOutcome::Failed, reason_of(refusal)),
    };
    Over {
        lend,
        step: planned.step.clone(),
        run_id: planned.run_id.clone(),
        is_save: planned.is_save,
        outcome,
        reason,
    }
}

struct Refused<'a> {
    lend: &'a TabLend,
    actor: &'a Actor,
    request: &'a Request<'a>,
    control: Option<&'a Control>,
}

fn note_refused(
    env: &Env<'_>,
    Refused {
        lend,
        actor,
        request,
        control,
    }: Refused<'_>,
    refusal: &Refusal,
) {
    let Some(reason) = reason_of(refusal) else {
        return;
    };
    step_over(
        env,
        Over {
            lend,
            step: step_for(env, request, control),
            run_id: actor.run_id.clone(),
            is_save: false,
            outcome: StepOutcome::Failed,
            reason: Some(reason),
        },
    );
}

pub(crate) fn act(
    env: &Env<'_>,
    actor: &Actor,
    request: Request<'_>,
) -> Result<Answer, BridgeError> {
    let lend = env.registry.lend_of(request.tab_id);
    let live = env.page.live_url();
    let live_origin = live_origin_of(env, live.as_ref());
    let refused = |refusal: Refusal| gate::error_of(&refusal);
    early(EarlyInput {
        lend: lend.as_ref(),
        session_id: &actor.session_id,
        state: env.registry.state_of(request.tab_id),
        live_origin: live_origin.as_deref(),
    })
    .map_err(refused)?;
    let lend = lend.ok_or_else(|| refused(Refusal::NotLent))?;
    idle(&lend).map_err(refused)?;
    let note = |refusal: Refusal, control: Option<&Control>| {
        let failed = Refused {
            lend: &lend,
            actor,
            request: &request,
            control,
        };
        note_refused(env, failed, &refusal);
        gate::error_of(&refusal)
    };
    let read = read_control(env, &request, &lend).map_err(|refusal| note(refusal, None))?;
    let judging = Judging {
        actor,
        request: &request,
        lend: &lend,
        read: &read,
    };
    let (judged, planned, ask) =
        judged_of(env, judging).map_err(|refusal| note(refusal, read.control.as_ref()))?;
    if !judged.is_ask {
        change(env, request.tab_id, |held| {
            if held.generation == planned.generation {
                held.act.now = Some(planned.step.clone());
            }
        });
        let pressed = press(
            env,
            &Pressing {
                actor_session: &actor.session_id,
                tab_id: request.tab_id,
                planned: &planned,
                ask_id: None,
            },
        );
        step_over(env, over_of(&lend, &planned, &pressed));
        return pressed.map(Answer::Done).map_err(refused);
    }
    let ask_id = ask.id.clone();
    open_ask(env, request.tab_id, Opened { ask, planned })
        .map(|()| Answer::Asked(ask_id))
        .map_err(refused)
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
        "away" => Refusal::SiteLeft,
        "changed" => Refusal::Changed,
        "moved" => Refusal::Moved,
        "covered" => Refusal::Never(Never::Covered),
        "sign_in" => Refusal::SignIn,
        "not_typable" => Refusal::NotTypable,
        "wrong_format" => Refusal::WrongFormat,
        "holds_text" => Refusal::HoldsText,
        "no_end" => Refusal::NoEnd,
        "not_focused" => Refusal::FocusMoved,
        "not_choosable" => Refusal::NotChoosable,
        "no_option" => Refusal::NoOption,
        _ => Refusal::PageDidNotAnswer,
    }
}

fn answer_of(env: &Env<'_>, script: &Script<'_>) -> Option<ActOutcome> {
    parse(&env.page.run(script).ok()?)
}

pub(super) fn run_checked(env: &Env<'_>, script: &Script<'_>) -> Result<ActOutcome, Refusal> {
    checked(answer_of(env, script).ok_or(Refusal::PageDidNotAnswer)?)
}

fn checked(outcome: ActOutcome) -> Result<ActOutcome, Refusal> {
    match outcome.error.as_deref() {
        Some(error) => {
            Err(attach::refusal_of(&outcome, error).unwrap_or_else(|| refusal_of(error)))
        }
        None if !outcome.ok => Err(Refusal::PageDidNotAnswer),
        None => Ok(outcome),
    }
}

pub(super) fn still_ours(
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
        None if planned.is_covered && !lend.is_covered => Err(Refusal::Changed),
        None => idle(&lend),
    }
}

pub(crate) fn press(env: &Env<'_>, pressing: &Pressing<'_>) -> Result<Done, Refusal> {
    let Pressing {
        actor_session,
        tab_id,
        planned,
        ask_id,
    } = *pressing;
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
        site: &lend.origin,
        is_asked: ask_id.is_some(),
        is_page_read: planned.is_page_read,
    };
    let note_sign_in = |refusal: &Refusal| {
        if *refusal == Refusal::SignIn {
            mark_sign_in(env, &lend, true);
        }
    };
    if planned.verb != Verb::Scroll {
        run_checked(env, &script_of(planned.verb.outline_op())).inspect_err(note_sign_in)?;
        still_ours(env, pressing)?;
    }
    if planned.verb == Verb::Type {
        env.registry.update_lend(tab_id, |held| {
            if held.generation == planned.generation {
                held.count_typed(planned.unasked, ask_id.is_some());
            }
        });
    }
    let staged = attach::send(
        env,
        Sending {
            pressing,
            lend: &lend,
        },
    )?;
    let started = env.registry.navigation_of(tab_id);
    let op = match planned.files.as_ref().map(|plan| plan.way) {
        Some(Way::Zone) => "hand",
        _ => planned.verb.script_op(),
    };
    let is_press = matches!(planned.verb, Verb::Click | Verb::Enter);
    if is_press {
        env.page.hold_back_chooser();
    }
    let answered = answer_of(env, &script_of(op))
        .ok_or(Refusal::NoAnswer)
        .and_then(checked)
        .inspect_err(note_sign_in);
    let outcome = answered.or_else(|refusal| {
        let has_left = env.registry.navigation_of(tab_id) != started;
        match refusal == Refusal::NoAnswer && planned.verb.writes() && has_left {
            true => Ok(ActOutcome {
                ok: true,
                is_changed: true,
                ..ActOutcome::default()
            }),
            false => Err(refusal),
        }
    });
    let outcome = outcome.inspect_err(|_| staged.drop_from(env))?;
    if is_press && env.page.chosen() != Chosen::NotOpened {
        return Err(Refusal::OpensChooser);
    }
    let landing = attach::settle(env, Settling { pressing, staged })?;
    log::info!(
        "{}{}",
        log_line(
            planned.run_id.as_deref().unwrap_or_default(),
            &lend.session_id,
            tab_id,
            &lend.origin,
            planned.verb,
        ),
        attach::log_tail(planned),
    );
    let act = LastAct {
        at: env.now_ms,
        kind: planned.verb,
        label: planned.label.clone(),
        text: typed_note(planned),
    };
    let is_landed = !matches!(landing, Some(Landing::Uploading(_) | Landing::Stuck(_)));
    change(env, tab_id, |held| {
        if held.generation == planned.generation {
            if is_landed {
                held.desk().note_act(act);
            }
            if ask_id.is_some() {
                held.stillness.news(env.clock_ms());
            }
            held.act.now = None;
        }
    });
    let live = env.page.live_url();
    if live_origin_of(env, live.as_ref()).as_deref() != Some(lend.origin.as_str()) {
        return Err(Refusal::WentAway);
    }
    let title = shown(&outcome.after.title, MAX_LINE_CHARS);
    let path = live
        .map(|url| shown(url.path(), MAX_LINE_CHARS))
        .unwrap_or_default();
    let is_changed = outcome.is_changed
        || env.registry.navigation_of(tab_id) != navigation
        || outcome.before.url != outcome.after.url
        || outcome.before.title != outcome.after.title;
    let field = outcome.field.filter(|_| planned.verb.writes());
    Ok(Done {
        title,
        path,
        is_changed,
        is_unread: planned.verb.writes() && field.is_none() && landing.is_none(),
        field,
        landing,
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
    let before = env.registry.lend_of(tab_id).ok_or(DeskRefusal::Gone)?;
    let taken = change(env, tab_id, |lend| {
        if lend.session_id != session_id {
            return Err(DeskRefusal::Gone);
        }
        let taken = lend.desk().answer(ask_id, is_allowed)?;
        lend.act.now = taken.as_ref().map(|planned| StepNow {
            started_at: env.now_ms,
            ..planned.step.clone()
        });
        Ok(taken)
    })
    .ok_or(DeskRefusal::Gone)??;
    let Some(mut planned) = taken else {
        let refused = before.pending.as_ref().map(|pending| &pending.planned);
        if let Some(planned) = refused {
            let over = Over {
                outcome: StepOutcome::Refused,
                reason: None,
                ..over_of(&before, planned, &Err(Refusal::TurnEnded))
            };
            step_over(env, over);
        }
        return Ok(());
    };
    planned.step.started_at = env.now_ms;
    let pressed = press_asked(env, tab_id, session_id, ask_id, &planned);
    step_over(env, over_of(&before, &planned, &pressed));
    let (resolution, end) = match pressed {
        Ok(done) => (Resolution::Done(done), None),
        Err(Refusal::WentAway) => (Resolution::Away, None),
        Err(refusal) => (Resolution::Ended, end_of(&refusal)),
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
        Refusal::NotLent | Refusal::WentAway | Refusal::TurnEnded => None,
        Refusal::Moved | Refusal::SiteLeft => Some(AskEnd::PageMoved),
        Refusal::Changed => Some(AskEnd::PageChanged),
        Refusal::Gone => Some(AskEnd::ControlGone),
        Refusal::Never(Never::Covered) => Some(AskEnd::Covered),
        Refusal::PageDidNotAnswer | Refusal::NoAnswer => Some(AskEnd::PageSlow),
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
        &Pressing {
            actor_session: session_id,
            tab_id,
            planned,
            ask_id: Some(ask_id),
        },
    )
}
