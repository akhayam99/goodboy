use std::collections::HashSet;
use std::sync::{LazyLock, Mutex};
use std::time::Duration;

use tauri::{AppHandle, Manager, Runtime, Url};

use super::acts::{live_origin_of, Env, Script};
use super::facts::{parse, ControlRead};
use super::live::with_env;
use super::never::origin_of_text;
use super::sign_in::is_sign_in_page;
use crate::browser::guard;
use crate::browser::lend::TabLend;
use crate::browser::registry::{BrowserRegistry, ReadyNote, TabState};
use crate::platform::web_act;
use crate::util::lock_or_recover;

const LOOK_STEP: Duration = Duration::from_secs(1);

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

#[derive(Clone, Debug, PartialEq, Eq)]
pub(super) struct Seen {
    navigation: u64,
    page: String,
    place: String,
    can_lend: bool,
    is_at_sign_in: bool,
}

fn page_of(url: &str) -> String {
    let Ok(mut page) = Url::parse(url) else {
        return url.to_string();
    };
    page.set_query(None);
    page.set_fragment(None);
    page.to_string()
}

fn seen_of(env: &Env<'_>, lend: &TabLend) -> Option<Seen> {
    let is_live = env.registry.state_of(&lend.tab_id) == Some(TabState::Live);
    if !is_live || env.page.is_loading() {
        return None;
    }
    let navigation = env.registry.navigation_of(&lend.tab_id)?;
    let live = env.page.live_url()?;
    let place = live_origin_of(env, Some(&live))?;
    if lend.act.is_away == (place == lend.origin) {
        return None;
    }
    let script = Script {
        op: "page",
        reference: "",
        text: "",
        option: "",
        to: "",
        expect: "",
        site: &place,
        is_asked: false,
        is_page_read: false,
    };
    let page = parse::<ControlRead>(&env.page.run(&script).ok()?)?.page;
    if origin_of_text(&page.url).as_ref() != Some(&place) || env.page.is_loading() {
        return None;
    }
    Some(Seen {
        navigation,
        is_at_sign_in: is_sign_in_page(&page.url, page.has_password),
        page: page_of(&page.url),
        place,
        can_lend: guard::may_lend(&live, env.origins),
    })
}

fn waiting_lend(registry: &BrowserRegistry, followed: &Followed) -> Option<TabLend> {
    registry
        .lend_of(&followed.tab_id)
        .filter(|lend| lend.generation == followed.generation && !lend.act.is_ready)
}

pub(super) fn look(env: &Env<'_>, followed: &Followed, last: &mut Option<Seen>) -> Next {
    let Some(lend) = waiting_lend(env.registry, followed) else {
        return Next::Stop;
    };
    let seen = seen_of(env, &lend);
    let is_settled = *last == seen;
    *last = seen;
    let noted = last.as_ref().and_then(|seen| {
        env.registry.note_ready(ReadyNote {
            tab_id: &followed.tab_id,
            generation: followed.generation,
            navigation: seen.navigation,
            place: &seen.place,
            can_lend: seen.can_lend,
            is_at_sign_in: seen.is_at_sign_in,
            is_settled,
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
    let mut last = None;
    loop {
        let look_app = app.clone();
        let look_at = followed.clone();
        let mut held = last.take();
        let (next, seen) = tauri::async_runtime::spawn_blocking(move || {
            let next = with_env(&look_app, &look_at.tab_id, |env| {
                look(env, &look_at, &mut held)
            });
            (next, held)
        })
        .await
        .unwrap_or((Next::Again, None));
        last = seen;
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
