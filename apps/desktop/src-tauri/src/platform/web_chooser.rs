#![cfg_attr(not(target_os = "macos"), allow(dead_code))]

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use tauri::{Runtime, Webview};

use crate::util::lock_or_recover;

const OFFER_LIMIT: Duration = Duration::from_secs(10);
const PRESS_LIMIT: Duration = Duration::from_secs(1);

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub(crate) enum Chosen {
    #[default]
    NotOpened,
    Given,
    OneOnly,
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum PanelAnswer {
    AskThePerson,
    Files(Vec<PathBuf>),
    Nothing,
}

struct Offer {
    paths: Vec<PathBuf>,
    until: Instant,
    chosen: Chosen,
}

static OFFERS: LazyLock<Mutex<HashMap<usize, Offer>>> = LazyLock::new(Mutex::default);

fn offer_at(view: usize, paths: Vec<PathBuf>, until: Instant) {
    let offer = Offer {
        paths,
        until,
        chosen: Chosen::NotOpened,
    };
    lock_or_recover(&OFFERS).insert(view, offer);
}

pub(super) fn answer_at(view: usize, takes_several: bool, now: Instant) -> PanelAnswer {
    let mut offers = lock_or_recover(&OFFERS);
    let Some(offer) = offers.get_mut(&view).filter(|offer| now < offer.until) else {
        return PanelAnswer::AskThePerson;
    };
    if offer.chosen != Chosen::NotOpened {
        return PanelAnswer::Nothing;
    }
    if offer.paths.is_empty() {
        offer.chosen = Chosen::Given;
        return PanelAnswer::Nothing;
    }
    if offer.paths.len() > 1 && !takes_several {
        offer.chosen = Chosen::OneOnly;
        return PanelAnswer::Nothing;
    }
    offer.chosen = Chosen::Given;
    PanelAnswer::Files(std::mem::take(&mut offer.paths))
}

fn chosen_at(view: usize) -> Chosen {
    lock_or_recover(&OFFERS)
        .get(&view)
        .map(|offer| offer.chosen)
        .unwrap_or_default()
}

#[cfg(target_os = "macos")]
fn view_of<R: Runtime>(webview: &Webview<R>) -> Option<usize> {
    if std::any::TypeId::of::<R>() != std::any::TypeId::of::<tauri::Wry>() {
        return None;
    }
    let (sender, receiver) = std::sync::mpsc::channel();
    webview
        .with_webview(move |platform| {
            let _ = sender.send(platform.inner() as usize);
        })
        .ok()?;
    receiver.recv_timeout(Duration::from_secs(3)).ok()
}

#[cfg(not(target_os = "macos"))]
fn view_of<R: Runtime>(_webview: &Webview<R>) -> Option<usize> {
    None
}

pub(crate) fn offer<R: Runtime>(webview: &Webview<R>, paths: Vec<PathBuf>) -> bool {
    let Some(view) = view_of(webview) else {
        return false;
    };
    offer_at(view, paths, Instant::now() + OFFER_LIMIT);
    true
}

pub(crate) fn hold_back<R: Runtime>(webview: &Webview<R>) {
    if let Some(view) = view_of(webview) {
        offer_at(view, Vec::new(), Instant::now() + PRESS_LIMIT);
    }
}

pub(crate) fn chosen<R: Runtime>(webview: &Webview<R>) -> Chosen {
    view_of(webview).map(chosen_at).unwrap_or_default()
}

pub(crate) fn end_offer<R: Runtime>(webview: &Webview<R>) {
    if let Some(view) = view_of(webview) {
        lock_or_recover(&OFFERS).remove(&view);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn paths(names: &[&str]) -> Vec<PathBuf> {
        names.iter().map(PathBuf::from).collect()
    }

    #[test]
    fn a_page_that_asks_on_its_own_still_asks_the_person() {
        let now = Instant::now();

        assert_eq!(answer_at(770_001, true, now), PanelAnswer::AskThePerson);
    }

    #[test]
    fn an_offer_is_given_once_and_only_to_its_own_view() {
        let now = Instant::now();
        offer_at(770_002, paths(&["/a.png", "/b.png"]), now + OFFER_LIMIT);

        assert_eq!(answer_at(770_003, true, now), PanelAnswer::AskThePerson);
        assert_eq!(chosen_at(770_002), Chosen::NotOpened);
        assert_eq!(
            answer_at(770_002, true, now),
            PanelAnswer::Files(paths(&["/a.png", "/b.png"]))
        );
        assert_eq!(chosen_at(770_002), Chosen::Given);
        assert_eq!(answer_at(770_002, true, now), PanelAnswer::Nothing);
    }

    #[test]
    fn a_chooser_for_one_file_takes_none_of_several() {
        let now = Instant::now();
        offer_at(770_004, paths(&["/a.png", "/b.png"]), now + OFFER_LIMIT);

        assert_eq!(answer_at(770_004, false, now), PanelAnswer::Nothing);
        assert_eq!(chosen_at(770_004), Chosen::OneOnly);
    }

    #[test]
    fn a_press_of_an_agent_opens_no_panel_and_says_that_one_was_asked_for() {
        let now = Instant::now();
        offer_at(770_006, vec![], now + PRESS_LIMIT);

        assert_eq!(answer_at(770_006, true, now), PanelAnswer::Nothing);
        assert_eq!(chosen_at(770_006), Chosen::Given);
        assert_eq!(
            answer_at(770_006, true, now + PRESS_LIMIT),
            PanelAnswer::AskThePerson
        );
    }

    #[test]
    fn an_old_offer_is_worth_nothing() {
        let now = Instant::now();
        offer_at(770_005, paths(&["/a.png"]), now);

        assert_eq!(answer_at(770_005, true, now), PanelAnswer::AskThePerson);
    }
}
