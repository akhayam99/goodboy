use std::collections::HashSet;
use std::sync::{LazyLock, Mutex};
use std::time::Duration;

use tauri::{AppHandle, Manager, Runtime};

use super::acts::{live_origin_of, Env, Script};
use super::facts::{parse, ControlRead};
use super::live::with_env;
use super::never::origin_of_text;
use super::sign_in::is_sign_in_page;
use crate::browser::lend::TabLend;
use crate::browser::registry::{BrowserRegistry, ReadyNote, TabState};
use crate::platform::web_act;
use crate::util::lock_or_recover;

const LOOK_STEP: Duration = Duration::from_millis(500);

static FOLLOWED: LazyLock<Mutex<HashSet<Followed>>> = LazyLock::new(|| Mutex::new(HashSet::new()));

#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub(super) struct Followed {
    pub(super) tab_id: String,
    pub(super) generation: u64,
}

#[derive(Debug, PartialEq, Eq)]
pub(super) enum Next {
    Stop,
    Again,
}

struct Seen {
    navigation: u64,
    is_at_sign_in: bool,
}

fn seen_of(env: &Env<'_>, lend: &TabLend) -> Option<Seen> {
    let is_live = env.registry.state_of(&lend.tab_id) == Some(TabState::Live);
    if !is_live || lend.act.is_away || env.page.is_loading() {
        return None;
    }
    let navigation = env.registry.navigation_of(&lend.tab_id)?;
    let site = Some(lend.origin.as_str());
    if live_origin_of(env, env.page.live_url().as_ref()).as_deref() != site {
        return None;
    }
    let script = Script {
        op: "page",
        reference: "",
        text: "",
        option: "",
        to: "",
        expect: "",
        site: &lend.origin,
        is_asked: false,
    };
    let page = parse::<ControlRead>(&env.page.run(&script).ok()?)?.page;
    if origin_of_text(&page.url).as_deref() != site || env.page.is_loading() {
        return None;
    }
    Some(Seen {
        navigation,
        is_at_sign_in: is_sign_in_page(&page.url, page.has_password),
    })
}

fn waiting_lend(registry: &BrowserRegistry, followed: &Followed) -> Option<TabLend> {
    registry
        .lend_of(&followed.tab_id)
        .filter(|lend| lend.generation == followed.generation && !lend.act.is_ready)
}

pub(super) fn look(env: &Env<'_>, followed: &Followed) -> Next {
    let Some(lend) = waiting_lend(env.registry, followed) else {
        return Next::Stop;
    };
    let noted = seen_of(env, &lend).and_then(|seen| {
        env.registry.note_ready(ReadyNote {
            tab_id: &followed.tab_id,
            generation: followed.generation,
            navigation: seen.navigation,
            is_at_sign_in: seen.is_at_sign_in,
        })
    });
    if let Some(update) = noted.filter(|update| update.out) {
        env.outbox.lend_changed(&update.window_label, &update.lend);
    }
    match waiting_lend(env.registry, followed) {
        Some(_) => Next::Again,
        None => Next::Stop,
    }
}

fn has_real_page<R: Runtime>() -> bool {
    web_act::is_supported() && std::any::TypeId::of::<R>() == std::any::TypeId::of::<tauri::Wry>()
}

async fn look_until_ready<R: Runtime>(app: AppHandle<R>, followed: Followed) {
    loop {
        let look_app = app.clone();
        let look_at = followed.clone();
        let next = tauri::async_runtime::spawn_blocking(move || {
            with_env(&look_app, &look_at.tab_id, |env| look(env, &look_at))
        })
        .await
        .unwrap_or(Next::Again);
        if next == Next::Stop {
            break;
        }
        tokio::time::sleep(LOOK_STEP).await;
    }
    lock_or_recover(&FOLLOWED).remove(&followed);
    let again = waiting_lend(&app.state::<BrowserRegistry>(), &followed);
    if let Some(lend) = again {
        follow(&app, &lend);
    }
}

pub(crate) fn follow<R: Runtime>(app: &AppHandle<R>, lend: &TabLend) {
    if lend.act.is_ready || !has_real_page::<R>() {
        return;
    }
    let followed = Followed {
        tab_id: lend.tab_id.clone(),
        generation: lend.generation,
    };
    if !lock_or_recover(&FOLLOWED).insert(followed.clone()) {
        return;
    }
    let looking: std::pin::Pin<Box<dyn std::future::Future<Output = ()> + Send>> =
        Box::pin(look_until_ready(app.clone(), followed));
    tauri::async_runtime::spawn(looking);
}
