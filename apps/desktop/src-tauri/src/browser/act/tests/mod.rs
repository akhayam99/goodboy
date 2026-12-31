use std::cell::RefCell;
use std::path::PathBuf;
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tauri::{LogicalPosition, LogicalSize, Rect, Url};

use super::acts::{act, Actor, Answer, Env, Outbox, Page, Request, Script};
use super::facts::Verb;
use super::step::StepNote;
use super::traffic::Traffic;
use crate::browser::guard::AppOrigins;
use crate::browser::lend::TabLend;
use crate::browser::profile::ProfileId;
use crate::browser::registry::{BrowserRegistry, LendRequest, NewTab};
use crate::platform::web_chooser::Chosen;
use crate::util::MessageError;

pub(super) const ORIGIN: &str = "https://acme.test";

pub(super) fn control(name: &str) -> Value {
    json!({
        "ref": "e1", "tag": "button", "role": "", "type": "", "name": name, "value": "",
        "options": [], "isOn": false, "isDisabled": false, "isCovered": false,
        "isEditable": false, "isMultiline": false, "href": "", "hrefRaw": "", "target": "",
        "hasDownload": false, "hasPopup": false, "autocomplete": "", "fieldName": "",
        "isSubmit": false, "form": null,
    })
}

pub(super) fn with(mut base: Value, pairs: &[(&str, Value)]) -> Value {
    for (key, value) in pairs {
        base[*key] = value.clone();
    }
    base
}

pub(super) fn link(name: &str, href: &str) -> Value {
    with(
        control(name),
        &[
            ("tag", json!("a")),
            ("href", json!(href)),
            ("hrefRaw", json!(href)),
        ],
    )
}

pub(super) fn form(method: &str, action: &str, has_submit: bool, fields: Value) -> Value {
    json!({ "method": method, "action": action, "hasSubmit": has_submit, "fields": fields })
}

pub(super) struct Fake {
    pub(super) control: RefCell<Option<Value>>,
    pub(super) page_url: String,
    pub(super) has_password: bool,
    pub(super) live: RefCell<String>,
    pub(super) live_after_act: RefCell<Option<String>>,
    pub(super) calls: RefCell<Vec<(String, String)>>,
    pub(super) answers_ok: bool,
    pub(super) did_react: bool,
    pub(super) fails: RefCell<Vec<(String, String)>>,
    pub(super) is_loading: RefCell<bool>,
    pub(super) loads_for: RefCell<usize>,
    pub(super) did_read_while_loading: RefCell<bool>,
    pub(super) rested_ms: RefCell<u128>,
    pub(super) landed: RefCell<Option<Value>>,
    pub(super) way: RefCell<&'static str>,
    pub(super) chosen: RefCell<Chosen>,
    pub(super) offered: RefCell<Vec<PathBuf>>,
    pub(super) offered_to: RefCell<String>,
    pub(super) traffic: RefCell<Traffic>,
    pub(super) slow_by: Duration,
}

impl Fake {
    pub(super) fn on(control: Value) -> Self {
        Self {
            control: RefCell::new(Some(control)),
            page_url: format!("{ORIGIN}/orders"),
            has_password: false,
            live: RefCell::new(format!("{ORIGIN}/orders")),
            live_after_act: RefCell::new(None),
            calls: RefCell::new(Vec::new()),
            answers_ok: true,
            did_react: false,
            fails: RefCell::new(Vec::new()),
            is_loading: RefCell::new(false),
            loads_for: RefCell::new(0),
            did_read_while_loading: RefCell::new(false),
            rested_ms: RefCell::new(0),
            landed: RefCell::new(None),
            way: RefCell::new("field"),
            chosen: RefCell::new(Chosen::NotOpened),
            offered: RefCell::default(),
            offered_to: RefCell::default(),
            traffic: RefCell::default(),
            slow_by: Duration::ZERO,
        }
    }

    pub(super) fn ops(&self) -> Vec<String> {
        self.calls
            .borrow()
            .iter()
            .map(|(op, _)| op.clone())
            .collect()
    }

    pub(super) fn pressed(&self) -> bool {
        self.ops().iter().any(|op| {
            !matches!(
                op.as_str(),
                "facts" | "controls" | "page" | "outline" | "point" | "fits" | "hold" | "release"
            )
        })
    }

    pub(super) fn page_json(&self) -> Value {
        json!({ "url": self.page_url, "title": "Orders", "hasPassword": self.has_password })
    }
}

impl Page for Fake {
    fn offer_files(&self, paths: Vec<PathBuf>, site: &str) -> bool {
        self.offered.borrow_mut().extend(paths);
        *self.offered_to.borrow_mut() = site.to_string();
        true
    }

    fn chosen(&self) -> Chosen {
        self.chosen.borrow().clone()
    }

    fn end_offer(&self) -> Chosen {
        self.chosen()
    }

    fn traffic(&self) -> Traffic {
        std::thread::sleep(self.slow_by);
        self.traffic.borrow().clone()
    }

    fn run(&self, script: &Script<'_>) -> Result<String, MessageError> {
        self.calls
            .borrow_mut()
            .push((script.op.to_string(), script.expect.to_string()));
        if !self.answers_ok {
            return Err(MessageError::Failed("page-text-unavailable".into()));
        }
        let control = self.control.borrow().clone();
        let bound = control.as_ref().map(Value::to_string).unwrap_or_default();
        if let Some((_, error)) = self.fails.borrow().iter().find(|(op, _)| op == script.op) {
            return Ok(json!({ "error": error }).to_string());
        }
        if matches!(script.op, "hold" | "release" | "stage" | "unstage") {
            return Ok(json!({ "ok": true }).to_string());
        }
        if script.op == "fits" && *self.way.borrow() != "field" {
            return Ok(json!({ "ok": true, "goal": "e1", "way": *self.way.borrow() }).to_string());
        }
        if script.op == "landed" {
            return Ok(json!({ "ok": true, "landed": *self.landed.borrow() }).to_string());
        }
        if script.op == "page" {
            return Ok(json!({ "page": self.page_json() }).to_string());
        }
        if script.op == "controls" {
            *self.did_read_while_loading.borrow_mut() = *self.loads_for.borrow() > 0;
            return Ok(json!({
                "page": self.page_json(),
                "controls": control.into_iter().collect::<Vec<_>>(),
            })
            .to_string());
        }
        if script.op == "facts" {
            return Ok(
                json!({ "page": self.page_json(), "control": control, "bound": bound }).to_string(),
            );
        }
        if script.expect != bound && script.op != "scroll" {
            return Ok(json!({ "error": "changed" }).to_string());
        }
        let moved = self.live_after_act.borrow().clone();
        if let Some(next) = moved.filter(|_| !matches!(script.op, "outline" | "point" | "fits")) {
            *self.live.borrow_mut() = next;
        }
        Ok(json!({
            "ok": true,
            "isChanged": self.did_react,
            "field": matches!(script.op, "type" | "choose").then(|| json!({
                "text": script.text, "characters": script.text.chars().count(), "isAsTyped": true,
            })),
            "before": { "url": self.page_url, "title": "Orders" },
            "after": { "url": self.page_url, "title": "Orders" },
        })
        .to_string())
    }

    fn live_url(&self) -> Option<Url> {
        Url::parse(&self.live.borrow()).ok()
    }

    fn is_loading(&self) -> bool {
        let left = *self.loads_for.borrow();
        *self.loads_for.borrow_mut() = left.saturating_sub(1);
        left > 0 || *self.is_loading.borrow()
    }

    fn rest(&self, step: Duration) {
        *self.rested_ms.borrow_mut() += step.as_millis();
    }
}

#[derive(Default)]
pub(super) struct Events {
    pub(super) changed: RefCell<usize>,
    pub(super) steps: RefCell<Vec<StepNote>>,
}

impl Outbox for Events {
    fn lend_changed(&self, _window_label: &str, _lend: &TabLend) {
        *self.changed.borrow_mut() += 1;
    }

    fn step_over(&self, _window_label: &str, note: &StepNote) {
        self.steps.borrow_mut().push(note.clone());
    }
}

pub(super) fn registry_with_lend(can_act: bool) -> BrowserRegistry {
    let registry = BrowserRegistry::default();
    registry.insert(NewTab {
        id: "t1",
        session_id: "s1",
        window_label: "main",
        profile: ProfileId::of_workspace("harborline").expect("workspace id is valid"),
        url: "https://acme.test/orders",
        rect: Rect {
            position: LogicalPosition::new(0.0, 0.0).into(),
            size: LogicalSize::new(10.0, 10.0).into(),
        },
        is_shown: true,
        opener_id: None,
        now_ms: 1,
    });
    registry
        .begin_lend(LendRequest {
            tab_id: "t1",
            session_id: "s1",
            origin: ORIGIN,
            navigation: 0,
            now_ms: 2,
        })
        .expect("lends");
    registry.update_lend("t1", |lend| lend.act.can_act = can_act);
    registry
}

pub(super) fn actor() -> Actor {
    Actor {
        session_id: "s1".into(),
        turn: None,
        run_id: Some("run-7".into()),
    }
}

pub(super) struct Rig {
    pub(super) registry: BrowserRegistry,
    pub(super) page: Fake,
    pub(super) events: Events,
}

impl Rig {
    pub(super) fn new(can_act: bool, control: Value) -> Self {
        Self {
            registry: registry_with_lend(can_act),
            page: Fake::on(control),
            events: Events::default(),
        }
    }

    pub(super) fn run<T>(&self, run: impl FnOnce(&Env<'_>) -> T) -> T {
        self.run_on(&self.page, run)
    }

    pub(super) fn run_on<T>(&self, page: &dyn Page, run: impl FnOnce(&Env<'_>) -> T) -> T {
        let origins = AppOrigins::with_dev_origin(None);
        let counter = std::cell::Cell::new(0);
        let ask_id = || {
            counter.set(counter.get() + 1);
            format!("ask-{}", counter.get())
        };
        run(&Env {
            registry: &self.registry,
            origins: &origins,
            page,
            outbox: &self.events,
            now_ms: 1_000,
            ask_id: &ask_id,
            step_id: &|| "step".to_string(),
            begun: Instant::now(),
        })
    }

    pub(super) fn act(
        &self,
        verb: Verb,
        text: Option<&str>,
    ) -> Result<Answer, crate::query_bridge::protocol::BridgeError> {
        self.act_at(verb, text, None)
    }

    pub(super) fn act_at(
        &self,
        verb: Verb,
        text: Option<&str>,
        to: Option<&str>,
    ) -> Result<Answer, crate::query_bridge::protocol::BridgeError> {
        self.run(|env| {
            act(
                env,
                &actor(),
                Request {
                    tab_id: "t1",
                    verb,
                    reference: "e1",
                    text,
                    option: None,
                    to,
                    files: None,
                },
            )
        })
    }

    pub(super) fn lend(&self) -> Option<TabLend> {
        self.registry.lend_of("t1")
    }
}

pub(super) struct Rival<'a> {
    pub(super) fake: &'a Fake,
    pub(super) registry: &'a BrowserRegistry,
    pub(super) op: &'static str,
    pub(super) meanwhile: &'a dyn Fn(&BrowserRegistry),
}

impl Page for Rival<'_> {
    fn run(&self, script: &Script<'_>) -> Result<String, MessageError> {
        let answer = self.fake.run(script);
        if script.op == self.op {
            (self.meanwhile)(self.registry);
        }
        answer
    }

    fn live_url(&self) -> Option<Url> {
        self.fake.live_url()
    }

    fn is_loading(&self) -> bool {
        if self.op == "loading" {
            (self.meanwhile)(self.registry);
        }
        self.fake.is_loading()
    }

    fn rest(&self, step: Duration) {
        self.fake.rest(step);
    }
}

pub(super) fn code_of(
    result: Result<Answer, crate::query_bridge::protocol::BridgeError>,
) -> Option<String> {
    result.expect_err("refused").code
}

mod app_pages;
mod attach;
mod carried;
mod flow;
mod lifetime;
mod press;
mod ready;
mod refusals;
mod steps;
