use std::collections::HashMap;

use serde::{Deserialize, Serialize};
use tauri::{Manager, Runtime, Webview};

use super::commands::{check_owner, refuse_browser_caller};
use super::lend::{announce_ends, announce_lend, EndReason, TabLend};
use super::registry::BrowserRegistry;
use crate::util::MessageError;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum SiteAnswer {
    Yes,
    Wide,
    No,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum LendStart {
    Hand,
    Earlier,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct StartAs {
    pub(crate) start: Option<LendStart>,
    pub(crate) is_covered: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct AnsweredSite {
    pub(crate) site: String,
    pub(crate) answer: SiteAnswer,
}

#[derive(Default)]
pub(crate) struct SiteAnswers {
    by_site: HashMap<(String, String), SiteAnswer>,
}

fn key_of(session_id: &str, name: &str) -> (String, String) {
    (session_id.to_string(), name.to_string())
}

impl SiteAnswers {
    pub(crate) fn note(&mut self, session_id: &str, site: &str, answer: SiteAnswer) {
        self.by_site.insert(key_of(session_id, site), answer);
    }

    pub(crate) fn may_start(&self, session_id: &str, site: &str, asked: StartAs) -> bool {
        let known = self.by_site.get(&key_of(session_id, site)).copied();
        match (asked.start, asked.is_covered) {
            (Some(LendStart::Hand), _) | (None, false) => true,
            (Some(LendStart::Earlier), true) => known == Some(SiteAnswer::Wide),
            (Some(LendStart::Earlier), false) => {
                matches!(known, Some(SiteAnswer::Yes | SiteAnswer::Wide))
            }
            (None, true) => false,
        }
    }

    pub(crate) fn of_session(&self, session_id: &str) -> Vec<AnsweredSite> {
        let mut found: Vec<AnsweredSite> = self
            .by_site
            .iter()
            .filter(|((session, _), _)| session == session_id)
            .map(|((_, site), answer)| AnsweredSite {
                site: site.clone(),
                answer: *answer,
            })
            .collect();
        found.sort_by(|a, b| a.site.cmp(&b.site));
        found
    }

    fn narrow(&mut self, session_ids: &[String]) {
        for ((session, _), answer) in &mut self.by_site {
            if *answer == SiteAnswer::Wide && session_ids.contains(session) {
                *answer = SiteAnswer::Yes;
            }
        }
    }

    pub(crate) fn forget_session(&mut self, session_id: &str) {
        self.by_site.retain(|(session, _), _| session != session_id);
    }
}

impl BrowserRegistry {
    pub(crate) fn may_start(&self, session_id: &str, site: &str, asked: StartAs) -> bool {
        self.with_answers(|answers, _| answers.may_start(session_id, site, asked))
    }

    pub(crate) fn note_start(&self, lend: &TabLend, asked: StartAs) -> Option<TabLend> {
        let start = asked.start?;
        self.with_answers(|answers, lends| {
            if start == LendStart::Hand {
                let answer = match asked.is_covered {
                    true => SiteAnswer::Wide,
                    false => SiteAnswer::Yes,
                };
                answers.note(&lend.session_id, &lend.origin, answer);
            }
            let held = lends
                .get_mut(&lend.tab_id)
                .filter(|held| held.generation == lend.generation)?;
            held.is_covered = asked.is_covered;
            Some(held.clone())
        })
    }

    pub(crate) fn end_cover_of(&self, session_ids: &[String]) -> Vec<TabLend> {
        self.with_answers(|answers, lends| {
            answers.narrow(session_ids);
            lends
                .values_mut()
                .filter(|lend| lend.is_covered && session_ids.contains(&lend.session_id))
                .map(|lend| {
                    lend.is_covered = false;
                    lend.clone()
                })
                .collect()
        })
    }

    pub(crate) fn refuse_site_of(&self, tab_id: &str) {
        if let Some(lend) = self.lend_of(tab_id) {
            self.refuse_site(&lend.session_id, &lend.origin);
        }
    }

    pub(crate) fn refuse_site(&self, session_id: &str, site: &str) {
        let lent: Vec<String> = self.with_answers(|answers, lends| {
            answers.note(session_id, site, SiteAnswer::No);
            lends
                .values()
                .filter(|lend| lend.session_id == session_id && lend.origin == site)
                .map(|lend| lend.tab_id.clone())
                .collect()
        });
        for tab_id in lent {
            self.end_lend(&tab_id, EndReason::Taken);
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct TakeBackArgs {
    pub(super) tab_id: String,
    #[serde(default)]
    is_by_hand: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RefuseSiteArgs {
    session_id: String,
    site: String,
}

pub(super) fn note_take_back<R: Runtime>(
    caller: &Webview<R>,
    args: &TakeBackArgs,
) -> Result<(), MessageError> {
    let registry = caller.state::<BrowserRegistry>();
    if !args.is_by_hand || registry.window_of(&args.tab_id).is_none() {
        return Ok(());
    }
    check_owner(caller, &args.tab_id)?;
    registry.refuse_site_of(&args.tab_id);
    Ok(())
}

pub(super) fn refuse_site<R: Runtime>(
    caller: &Webview<R>,
    args: &RefuseSiteArgs,
) -> Result<(), MessageError> {
    refuse_browser_caller(caller)?;
    caller
        .state::<BrowserRegistry>()
        .refuse_site(&args.session_id, &args.site);
    announce_ends(caller.app_handle());
    Ok(())
}

pub(super) fn end_cover<R: Runtime>(
    caller: &Webview<R>,
    session_ids: &[String],
) -> Result<(), MessageError> {
    refuse_browser_caller(caller)?;
    let registry = caller.state::<BrowserRegistry>();
    for lend in registry.end_cover_of(session_ids) {
        if let Some(window_label) = registry.window_of(&lend.tab_id) {
            announce_lend(caller.app_handle(), &window_label, &lend);
        }
    }
    Ok(())
}

pub(super) fn answers_of<R: Runtime>(
    caller: &Webview<R>,
    session_id: &str,
) -> Result<Vec<AnsweredSite>, MessageError> {
    refuse_browser_caller(caller)?;
    Ok(caller
        .state::<BrowserRegistry>()
        .with_answers(|answers, _| answers.of_session(session_id)))
}

#[cfg(test)]
mod tests {
    use super::*;

    const SITE: &str = "https://acme.test";

    #[test]
    fn a_yes_is_for_one_site_of_one_session_and_ends_with_it() {
        let mut answers = SiteAnswers::default();
        answers.note("s1", SITE, SiteAnswer::Yes);
        answers.note("s2", "https://northwind.test", SiteAnswer::Yes);

        assert_eq!(
            answers.of_session("s1"),
            vec![AnsweredSite {
                site: SITE.into(),
                answer: SiteAnswer::Yes
            }]
        );
        answers.forget_session("s1");
        assert_eq!(answers.of_session("s1"), vec![]);
        assert_eq!(answers.of_session("s2").len(), 1);
    }

    fn may(answers: &SiteAnswers, start: LendStart, is_covered: bool) -> bool {
        let asked = StartAs {
            start: Some(start),
            is_covered,
        };
        answers.may_start("s1", SITE, asked)
    }

    #[test]
    fn a_no_stands_until_a_yes_by_hand() {
        let mut answers = SiteAnswers::default();
        for answer in [SiteAnswer::Yes, SiteAnswer::Wide] {
            answers.note("s1", SITE, answer);
            answers.note("s1", SITE, SiteAnswer::No);
            assert!(!may(&answers, LendStart::Earlier, false));
            assert!(!may(&answers, LendStart::Earlier, true));
            assert!(may(&answers, LendStart::Hand, true));
        }
    }

    #[test]
    fn a_narrow_yes_never_starts_a_covered_job_and_a_wide_one_starts_both() {
        let mut answers = SiteAnswers::default();
        assert!(!may(&answers, LendStart::Earlier, false));

        answers.note("s1", SITE, SiteAnswer::Yes);
        assert!(may(&answers, LendStart::Earlier, false));
        assert!(!may(&answers, LendStart::Earlier, true));

        answers.note("s1", SITE, SiteAnswer::Wide);
        assert!(may(&answers, LendStart::Earlier, false));
        assert!(may(&answers, LendStart::Earlier, true));
    }

    #[test]
    fn a_wide_yes_is_for_one_site_of_one_session_and_never_comes_with_no_start() {
        let mut answers = SiteAnswers::default();
        answers.note("s1", SITE, SiteAnswer::Wide);
        let earlier = StartAs {
            start: Some(LendStart::Earlier),
            is_covered: true,
        };

        assert!(answers.may_start("s1", SITE, earlier));
        for (session, site) in [
            ("s1", "https://acme.test:8443"),
            ("s1", "http://acme.test"),
            ("s1", "https://pay.acme.test"),
            ("s2", SITE),
        ] {
            assert!(
                !answers.may_start(session, site, earlier),
                "{session} {site}"
            );
        }
        let unsaid = StartAs {
            start: None,
            is_covered: true,
        };
        assert!(!answers.may_start("s1", SITE, unsaid));
    }
}
