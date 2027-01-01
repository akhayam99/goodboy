use std::cell::RefCell;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use serde_json::Value;
use tauri::{AppHandle, Emitter, EventTarget, Manager, Runtime, Url, Webview};

use super::acts::{self, Actor, Answer, Answering, Env, Outbox, Page, Request, Script};
use super::controls::{self, Listing};
use super::cover_words::closed_words_json;
use super::desk::DeskRefusal;
use super::facts::Verb;
use super::files::PickParams;
use super::held::{Held, Paint};
use super::queue::Queue;
use super::ready::follow;
use super::reply;
use super::settle::settle;
use super::step::{read_step, StepNote, StepOutcome, StepReason, STEP_EVENT};
use super::stillness::{print_of, same_page, SAME_ACT};
use super::traffic::{traffic_of, Traffic};
use super::wait::{self, Poll};
use super::words::secret_words_json;
use crate::browser::console::{read_console, Cursor};
use crate::browser::guard::{self, AppOrigins};
use crate::browser::lend::{announce_ends, announce_lend, TabLend};
use crate::browser::passkey_host::lend_woke;
use crate::browser::reason::{self, ASK_GONE, PAGE_TEXT_UNAVAILABLE};
use crate::browser::registry::{Arrival, BrowserRegistry};
use crate::platform::web_chooser::Chosen;
use crate::platform::{web_act, web_chooser, web_url};
use crate::query_bridge::protocol::BridgeError;
use crate::query_bridge::TurnId;
use crate::query_bridge::ACTING_ROLE;
use crate::util::{now_ms, uuid_v4, MessageError};

const ACT_SCRIPT: &str = concat!(
    include_str!("dom.js"),
    "\n",
    include_str!("facts.js"),
    "\n",
    include_str!("signs.js"),
    "\n",
    include_str!("reading.js"),
    "\n",
    include_str!("attach.js"),
    "\n",
    include_str!("landed.js"),
    "\n",
    include_str!("act.js")
);

static STORE: LazyLock<String> = LazyLock::new(uuid_v4);

static NEXT_ASK: AtomicU64 = AtomicU64::new(1);

fn next_ask_id() -> String {
    format!("ask-{}", NEXT_ASK.fetch_add(1, Ordering::Relaxed))
}

struct LivePage<R: Runtime> {
    webview: Option<Webview<R>>,
    heard: RefCell<Cursor>,
}

impl<R: Runtime> LivePage<R> {
    fn of(app: &AppHandle<R>, tab_id: &str) -> Self {
        Self {
            webview: app.get_webview(&guard::label_of(tab_id)),
            heard: RefCell::new(Cursor::start()),
        }
    }
}

impl<R: Runtime> Page for LivePage<R> {
    fn run(&self, script: &Script<'_>) -> Result<String, MessageError> {
        let Some(webview) = &self.webview else {
            return Err(reason::failed(PAGE_TEXT_UNAVAILABLE));
        };
        let deadline = web_act::deadline_after(now_ms()).to_string();
        let secrets = secret_words_json();
        let closed = closed_words_json();
        let yes_if = |is_so: bool| match is_so {
            true => "yes",
            false => "",
        };
        web_act::run_act(
            webview,
            web_act::ActCall {
                body: ACT_SCRIPT,
                arguments: &[
                    ("op", script.op),
                    ("ref", script.reference),
                    ("text", script.text),
                    ("option", script.option),
                    ("to", script.to),
                    ("expect", script.expect),
                    ("site", script.site),
                    ("store", &STORE),
                    ("asked", yes_if(script.is_asked)),
                    ("watched", yes_if(script.is_page_read)),
                    ("closed", &closed),
                    ("deadline", &deadline),
                    ("secrets", &secrets),
                ],
            },
            PAGE_TEXT_UNAVAILABLE,
        )
    }

    fn live_url(&self) -> Option<Url> {
        self.webview.as_ref().and_then(web_url::live_url_of)
    }

    fn is_loading(&self) -> bool {
        self.webview.as_ref().is_none_or(web_url::is_loading)
    }

    fn rest(&self, step: Duration) {
        std::thread::sleep(step);
    }

    fn offer_files(&self, paths: Vec<PathBuf>, site: &str) -> bool {
        self.webview
            .as_ref()
            .is_some_and(|webview| web_chooser::offer(webview, web_chooser::Lent { paths, site }))
    }

    fn hold_back_chooser(&self) {
        if let Some(webview) = &self.webview {
            web_chooser::hold_back(webview);
        }
    }

    fn chosen(&self) -> Chosen {
        self.webview
            .as_ref()
            .map(web_chooser::chosen)
            .unwrap_or_default()
    }

    fn end_offer(&self) -> Chosen {
        self.webview
            .as_ref()
            .map(web_chooser::end_offer)
            .unwrap_or_default()
    }

    fn traffic(&self) -> Traffic {
        let cursor = self.heard.borrow().clone();
        let Some(read) = self
            .webview
            .as_ref()
            .and_then(|webview| read_console(webview, cursor).ok())
        else {
            return Traffic::default();
        };
        self.heard.replace(read.next_cursor());
        traffic_of(&read)
    }
}

static HELD: LazyLock<Mutex<Held>> = LazyLock::new(|| Mutex::new(Held::default()));

struct Painting {
    tab_id: String,
    op: &'static str,
    reference: String,
    site: String,
}

static PAINTS: LazyLock<Queue> = LazyLock::new(Queue::start);

fn paint<R: Runtime>(
    app: &AppHandle<R>,
    Painting {
        tab_id,
        op,
        reference,
        site,
    }: Painting,
) {
    let app = app.clone();
    PAINTS.push(Box::new(move || {
        let is_stale = op == "hold" && !HELD.lock().is_ok_and(|held| held.keeps(&tab_id));
        if is_stale {
            return;
        }
        let page = LivePage::of(&app, &tab_id);
        let _ = page.run(&Script {
            op,
            reference: &reference,
            text: "",
            option: "",
            to: "",
            expect: "",
            site: &site,
            is_asked: false,
            is_page_read: false,
        });
    }));
}

fn paint_after<R: Runtime>(app: &AppHandle<R>, lend: &TabLend) {
    let Ok(mut held) = HELD.lock() else {
        return;
    };
    let painting = match held.step(lend) {
        None => return,
        Some(Paint::Hold { reference }) => Painting {
            tab_id: lend.tab_id.clone(),
            op: "hold",
            reference,
            site: lend.origin.clone(),
        },
        Some(Paint::Release) => Painting {
            tab_id: lend.tab_id.clone(),
            op: "release",
            reference: String::new(),
            site: lend.origin.clone(),
        },
    };
    paint(app, painting);
}

pub(crate) fn release_lost<R: Runtime>(app: &AppHandle<R>) {
    let Some(registry) = app.try_state::<BrowserRegistry>() else {
        return;
    };
    let Ok(mut held) = HELD.lock() else {
        return;
    };
    for tab_id in held.tabs() {
        let is_asking = registry
            .lend_of(&tab_id)
            .is_some_and(|lend| lend.act.ask.is_some());
        if !is_asking && held.gone(&tab_id) {
            paint(
                app,
                Painting {
                    tab_id,
                    op: "release",
                    reference: String::new(),
                    site: String::new(),
                },
            );
        }
    }
    for tab_id in held.pointed() {
        if registry.lend_of(&tab_id).is_none() && held.leaves(&tab_id) {
            paint(
                app,
                Painting {
                    tab_id,
                    op: "leave",
                    reference: String::new(),
                    site: String::new(),
                },
            );
        }
    }
}

struct LiveOutbox<'a, R: Runtime> {
    app: &'a AppHandle<R>,
}

impl<R: Runtime> Outbox for LiveOutbox<'_, R> {
    fn lend_changed(&self, window_label: &str, lend: &TabLend) {
        if lend.act.is_awake() {
            lend_woke(self.app, &lend.tab_id);
        }
        announce_lend(self.app, window_label, lend);
        paint_after(self.app, lend);
        follow(self.app, lend);
    }

    fn step_over(&self, window_label: &str, note: &StepNote) {
        let _ = self
            .app
            .emit_to(EventTarget::webview_window(window_label), STEP_EVENT, note);
    }
}

pub(crate) struct ReadDone<'a> {
    pub(crate) session_id: &'a str,
    pub(crate) tab_id: &'a str,
    pub(crate) role: &'a str,
    pub(crate) run_id: Option<&'a str>,
    pub(crate) look: Option<Look<'a>>,
}

#[derive(Clone, Copy)]
pub(crate) struct Look<'a> {
    pub(crate) kind: &'a str,
    pub(crate) print: u64,
}

pub(crate) fn note_read<R: Runtime>(app: &AppHandle<R>, read: ReadDone<'_>) -> Option<String> {
    let registry = app.state::<BrowserRegistry>();
    let lend = registry
        .lend_of(read.tab_id)
        .filter(|lend| lend.session_id == read.session_id && lend.act.can_act);
    let (Some(lend), Some(window_label)) = (lend, registry.window_of(read.tab_id)) else {
        return None;
    };
    if read.role != ACTING_ROLE {
        return None;
    }
    let at = now_ms();
    let still_since = read.look.and_then(|look| {
        registry
            .update_lend(read.tab_id, |held| {
                (held.generation == lend.generation)
                    .then(|| held.stillness.look(look.kind, look.print, at))
                    .flatten()
            })?
            .out
    });
    LiveOutbox { app }.step_over(
        &window_label,
        &StepNote {
            step: read_step(uuid_v4(), still_since.unwrap_or(at)),
            session_id: lend.session_id,
            tab_id: lend.tab_id,
            run_id: read.run_id.map(str::to_string),
            site: lend.origin,
            is_save: false,
            outcome: StepOutcome::Done,
            reason: still_since.map(|_| StepReason::NothingNew),
            at,
        },
    );
    still_since.map(|since| same_page(at - since))
}

pub(super) fn with_env<R: Runtime, T>(
    app: &AppHandle<R>,
    tab_id: &str,
    run: impl FnOnce(&Env<'_>) -> T,
) -> T {
    let registry = app.state::<BrowserRegistry>();
    let origins = AppOrigins::of_app(app);
    let page = LivePage::of(app, tab_id);
    let outbox = LiveOutbox { app };
    let ask_id = next_ask_id;
    run(&Env {
        registry: &registry,
        origins: &origins,
        page: &page,
        outbox: &outbox,
        now_ms: now_ms(),
        ask_id: &ask_id,
        step_id: &uuid_v4,
        begun: Instant::now(),
    })
}

pub(crate) struct ActCall<'a> {
    pub(crate) actor: Actor,
    pub(crate) tab_id: &'a str,
    pub(crate) verb: Verb,
    pub(crate) reference: &'a str,
    pub(crate) text: Option<&'a str>,
    pub(crate) option: Option<&'a str>,
    pub(crate) to: Option<&'a str>,
    pub(crate) files: Option<PickParams<'a>>,
}

struct Tried<'a> {
    tab_id: &'a str,
    tried: String,
}

fn tell_same_act(
    registry: &BrowserRegistry,
    Tried { tab_id, tried }: Tried<'_>,
    answer: Result<Value, BridgeError>,
) -> Result<Value, BridgeError> {
    let end = match &answer {
        Ok(value) if value["changed"] == false && value["state"] == "done" => String::new(),
        Ok(_) => {
            registry.update_lend(tab_id, |held| held.stillness.news(now_ms()));
            return answer;
        }
        Err(error) => error.message.clone(),
    };
    let is_same = registry
        .update_lend(tab_id, |held| {
            held.stillness.act(print_of(&format!("{tried} {end}")))
        })
        .is_some_and(|update| update.out);
    if !is_same {
        return answer;
    }
    match answer {
        Ok(mut value) => {
            value["next"] = Value::from(SAME_ACT);
            Ok(value)
        }
        Err(error) => Err(BridgeError {
            message: format!("{} {SAME_ACT}", error.message),
            ..error
        }),
    }
}

pub(crate) fn act<R: Runtime>(
    app: &AppHandle<R>,
    ActCall {
        actor,
        tab_id,
        verb,
        reference,
        text,
        option,
        to,
        files,
    }: ActCall<'_>,
) -> Result<Value, BridgeError> {
    let tried = format!(
        "{verb:?} {reference} {} {}",
        text.or(option).unwrap_or_default(),
        to.unwrap_or_default()
    );
    with_env(app, tab_id, |env| {
        let answer = acts::act(
            env,
            &actor,
            Request {
                tab_id,
                verb,
                reference,
                text,
                option,
                to,
                files,
            },
        )
        .map(|answer: Answer| reply::of_answer(&answer));
        match verb {
            Verb::Scroll => answer,
            _ => tell_same_act(env.registry, Tried { tab_id, tried }, answer),
        }
    })
}

pub(crate) fn wait_for_page<R: Runtime>(app: &AppHandle<R>, tab_id: &str) {
    with_env(app, tab_id, |env| settle(env, tab_id));
}

pub(crate) struct ListCall<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) role: &'a str,
    pub(crate) run_id: Option<&'a str>,
    pub(crate) reference: Option<&'a str>,
}

pub(crate) fn list<R: Runtime>(
    app: &AppHandle<R>,
    ListCall {
        tab_id,
        session_id,
        role,
        run_id,
        reference,
    }: ListCall<'_>,
) -> Result<Value, BridgeError> {
    let answer = with_env(app, tab_id, |env| {
        settle(env, tab_id);
        controls::controls(
            env,
            Listing {
                tab_id,
                session_id,
                role,
                reference,
            },
        )
    })?;
    let mut value =
        serde_json::to_value(answer).map_err(|error| BridgeError::from(error.to_string()))?;
    let kind = format!("controls {}", reference.unwrap_or_default());
    let next = note_read(
        app,
        ReadDone {
            session_id,
            tab_id,
            role,
            run_id,
            look: Some(Look {
                kind: &kind,
                print: print_of(&value.to_string()),
            }),
        },
    );
    if let Some(next) = next {
        value["next"] = Value::from(next);
    }
    Ok(value)
}

pub(crate) struct WaitCall<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) ask_id: &'a str,
    pub(crate) turn: Option<TurnId>,
}

pub(crate) async fn wait<R: Runtime>(
    app: &AppHandle<R>,
    WaitCall {
        tab_id,
        session_id,
        ask_id,
        turn,
    }: WaitCall<'_>,
) -> Result<Value, BridgeError> {
    let polled = wait::wait_loop(wait::WAIT_LIMIT, wait::WAIT_STEP, || {
        let registry = app.state::<BrowserRegistry>();
        let polled = wait::poll_once(Poll {
            registry: &registry,
            tab_id,
            session_id,
            ask_id,
            turn,
        });
        announce_ends(app);
        polled
    })
    .await;
    wait::settled_value(polled, ask_id)
}

pub(crate) struct AnswerCall<'a> {
    pub(crate) tab_id: &'a str,
    pub(crate) session_id: &'a str,
    pub(crate) ask_id: &'a str,
    pub(crate) is_allowed: bool,
}

pub(crate) fn answer<R: Runtime>(
    app: &AppHandle<R>,
    AnswerCall {
        tab_id,
        session_id,
        ask_id,
        is_allowed,
    }: AnswerCall<'_>,
) -> Result<(), MessageError> {
    with_env(app, tab_id, |env| {
        acts::answer(
            env,
            Answering {
                tab_id,
                session_id,
                ask_id,
                is_allowed,
            },
        )
    })
    .map_err(|refusal| match refusal {
        DeskRefusal::Gone | DeskRefusal::Busy | DeskRefusal::TurnEnded | DeskRefusal::Away => {
            reason::refused(ASK_GONE)
        }
    })
}

pub(crate) fn note_sign_in<R: Runtime>(app: &AppHandle<R>, lend: &TabLend, is_at_sign_in: bool) {
    with_env(app, &lend.tab_id, |env| {
        acts::mark_sign_in(env, lend, is_at_sign_in)
    });
}

pub(crate) fn after_landing<R: Runtime>(app: &AppHandle<R>, arrival: Arrival<'_>) {
    let Some(registry) = app.try_state::<BrowserRegistry>() else {
        return;
    };
    let moved = registry.note_arrival(arrival);
    if let Some(update) = moved.filter(|update| update.out) {
        LiveOutbox { app }.lend_changed(&update.window_label, &update.lend);
    }
}
