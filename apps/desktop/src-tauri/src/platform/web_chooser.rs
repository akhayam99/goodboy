#![cfg_attr(not(target_os = "macos"), allow(dead_code))]

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use tauri::{Runtime, Webview};

use crate::util::lock_or_recover;

const OFFER_LIMIT: Duration = Duration::from_secs(10);
const PRESS_LIMIT: Duration = Duration::from_secs(1);
const PERSON_LIMIT: Duration = Duration::from_secs(1);

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub(crate) enum Chosen {
    #[default]
    NotOpened,
    Given,
    OneOnly,
    OtherSite(String),
}

#[derive(Debug, PartialEq, Eq)]
pub(crate) enum PanelAnswer {
    AskThePerson,
    Files(Vec<PathBuf>),
    Nothing,
}

pub(crate) struct Lent<'a> {
    pub(crate) paths: Vec<PathBuf>,
    pub(crate) site: &'a str,
}

pub(super) struct PanelAsk {
    pub(super) view: usize,
    pub(super) site: String,
    pub(super) takes_several: bool,
    pub(super) now: Instant,
}

struct Offer {
    paths: Vec<PathBuf>,
    site: String,
    until: Instant,
    chosen: Chosen,
}

static OFFERS: LazyLock<Mutex<HashMap<usize, Offer>>> = LazyLock::new(Mutex::default);
static PRESSES: LazyLock<Mutex<HashMap<usize, Instant>>> = LazyLock::new(Mutex::default);

pub(super) fn note_person_press(view: usize, now: Instant) {
    let mut presses = lock_or_recover(&PRESSES);
    presses.retain(|_, at| now.saturating_duration_since(*at) < PERSON_LIMIT);
    presses.insert(view, now);
}

fn has_person_pressed(view: usize, now: Instant) -> bool {
    lock_or_recover(&PRESSES)
        .get(&view)
        .is_some_and(|at| now.saturating_duration_since(*at) < PERSON_LIMIT)
}

fn offer_at(view: usize, Lent { paths, site }: Lent<'_>, until: Instant) {
    let offer = Offer {
        paths,
        site: site.to_string(),
        until,
        chosen: Chosen::NotOpened,
    };
    lock_or_recover(&OFFERS).insert(view, offer);
}

pub(super) fn answer_at(
    PanelAsk {
        view,
        site,
        takes_several,
        now,
    }: PanelAsk,
) -> PanelAnswer {
    if has_person_pressed(view, now) {
        return PanelAnswer::AskThePerson;
    }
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
    if site != offer.site {
        offer.chosen = Chosen::OtherSite(site);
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
        .map(|offer| offer.chosen.clone())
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

pub(crate) fn offer<R: Runtime>(webview: &Webview<R>, lent: Lent<'_>) -> bool {
    let Some(view) = view_of(webview) else {
        return false;
    };
    offer_at(view, lent, Instant::now() + OFFER_LIMIT);
    true
}

pub(crate) fn hold_back<R: Runtime>(webview: &Webview<R>) {
    if let Some(view) = view_of(webview) {
        let nothing = Lent {
            paths: Vec::new(),
            site: "",
        };
        offer_at(view, nothing, Instant::now() + PRESS_LIMIT);
    }
}

pub(crate) fn chosen<R: Runtime>(webview: &Webview<R>) -> Chosen {
    view_of(webview).map(chosen_at).unwrap_or_default()
}

pub(crate) fn end_offer<R: Runtime>(webview: &Webview<R>) -> Chosen {
    view_of(webview)
        .and_then(|view| lock_or_recover(&OFFERS).remove(&view))
        .map(|offer| offer.chosen)
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    const SITE: &str = "https://acme.test";

    fn paths(names: &[&str]) -> Vec<PathBuf> {
        names.iter().map(PathBuf::from).collect()
    }

    fn lent(names: &[&str]) -> Lent<'static> {
        Lent {
            paths: paths(names),
            site: SITE,
        }
    }

    fn ask(view: usize, now: Instant) -> PanelAsk {
        PanelAsk {
            view,
            site: SITE.into(),
            takes_several: true,
            now,
        }
    }

    #[test]
    fn a_page_that_asks_on_its_own_still_asks_the_person() {
        assert_eq!(
            answer_at(ask(770_001, Instant::now())),
            PanelAnswer::AskThePerson
        );
    }

    #[test]
    fn an_offer_is_given_once_and_only_to_its_own_view() {
        let now = Instant::now();
        offer_at(770_002, lent(&["/a.png", "/b.png"]), now + OFFER_LIMIT);

        assert_eq!(answer_at(ask(770_003, now)), PanelAnswer::AskThePerson);
        assert_eq!(chosen_at(770_002), Chosen::NotOpened);
        assert_eq!(
            answer_at(ask(770_002, now)),
            PanelAnswer::Files(paths(&["/a.png", "/b.png"]))
        );
        assert_eq!(chosen_at(770_002), Chosen::Given);
        assert_eq!(answer_at(ask(770_002, now)), PanelAnswer::Nothing);
    }

    #[test]
    fn a_chooser_for_one_file_takes_none_of_several() {
        let now = Instant::now();
        offer_at(770_004, lent(&["/a.png", "/b.png"]), now + OFFER_LIMIT);

        let one = PanelAsk {
            takes_several: false,
            ..ask(770_004, now)
        };
        assert_eq!(answer_at(one), PanelAnswer::Nothing);
        assert_eq!(chosen_at(770_004), Chosen::OneOnly);
    }

    #[test]
    fn a_chooser_of_another_site_gets_nothing_and_is_named() {
        let now = Instant::now();
        for (view, site) in [(770_007, "https://northwind.test"), (770_008, "")] {
            offer_at(view, lent(&["/a.png"]), now + OFFER_LIMIT);
            let other = PanelAsk {
                site: site.into(),
                ..ask(view, now)
            };

            assert_eq!(answer_at(other), PanelAnswer::Nothing);
            assert_eq!(chosen_at(view), Chosen::OtherSite(site.into()));
        }
    }

    #[test]
    fn a_press_of_an_agent_opens_no_panel_and_says_that_one_was_asked_for() {
        let now = Instant::now();
        offer_at(770_006, lent(&[]), now + PRESS_LIMIT);

        assert_eq!(answer_at(ask(770_006, now)), PanelAnswer::Nothing);
        assert_eq!(chosen_at(770_006), Chosen::Given);
        assert_eq!(
            answer_at(ask(770_006, now + PRESS_LIMIT)),
            PanelAnswer::AskThePerson
        );
    }

    #[test]
    fn the_press_of_the_person_opens_their_own_panel_and_takes_nothing_of_the_agent() {
        let now = Instant::now();
        for (view, names) in [(770_009, &[] as &[&str]), (770_010, &["/a.png"])] {
            offer_at(view, lent(names), now + OFFER_LIMIT);
            note_person_press(view, now);

            assert_eq!(answer_at(ask(view, now)), PanelAnswer::AskThePerson);
            assert_eq!(chosen_at(view), Chosen::NotOpened);
            assert_ne!(
                answer_at(ask(view, now + PERSON_LIMIT)),
                PanelAnswer::AskThePerson
            );
        }
    }

    #[test]
    fn an_old_offer_is_worth_nothing() {
        let now = Instant::now();
        offer_at(770_005, lent(&["/a.png"]), now);

        assert_eq!(answer_at(ask(770_005, now)), PanelAnswer::AskThePerson);
    }
}
