use std::collections::{HashMap, HashSet};
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{Manager, Runtime, Webview};

use super::act::cover::Cover;
use super::commands::{check_owner, refuse_browser_caller};
use super::lend::TabLend;
use super::registry::BrowserRegistry;
use crate::util::{now_ms, MessageError};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum SiteAnswer {
    Yes,
    Level,
    No,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) enum LendStart {
    Hand,
    Earlier,
    Level,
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
    spent_by_message: HashMap<(String, String), bool>,
    attached_by_message: HashMap<(String, String), HashSet<PathBuf>>,
    closed_at: HashMap<String, i64>,
}

fn key_of(session_id: &str, name: &str) -> (String, String) {
    (session_id.to_string(), name.to_string())
}

impl SiteAnswers {
    pub(crate) fn note(&mut self, session_id: &str, site: &str, answer: SiteAnswer) {
        let key = key_of(session_id, site);
        if answer == SiteAnswer::Level && self.by_site.contains_key(&key) {
            return;
        }
        self.by_site.insert(key, answer);
    }

    pub(crate) fn may_start(&self, session_id: &str, site: &str, start: LendStart) -> bool {
        let known = self.by_site.get(&key_of(session_id, site)).copied();
        match start {
            LendStart::Hand => true,
            LendStart::Earlier => known == Some(SiteAnswer::Yes),
            LendStart::Level => known != Some(SiteAnswer::No),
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

    pub(crate) fn admit(&mut self, session_id: &str, cover: Cover) -> Option<Cover> {
        let closed_at = self.closed_at.get(session_id).copied();
        if closed_at.is_some_and(|closed_at| cover.said_at < closed_at) {
            return None;
        }
        let key = key_of(session_id, &cover.message);
        match self.spent_by_message.get(&key) {
            Some(true) => None,
            Some(false) => Some(cover),
            None if cover.is_again => None,
            None => {
                self.spent_by_message.insert(key, false);
                Some(cover)
            }
        }
    }

    pub(crate) fn spend(&mut self, session_id: &str, message: &str) -> bool {
        match self.spent_by_message.get_mut(&key_of(session_id, message)) {
            Some(is_spent) if !*is_spent => {
                *is_spent = true;
                true
            }
            _ => false,
        }
    }

    pub(crate) fn has_attached(&self, session_id: &str, message: &str, paths: &[PathBuf]) -> bool {
        self.attached_by_message
            .get(&key_of(session_id, message))
            .is_some_and(|held| paths.iter().any(|path| held.contains(path)))
    }

    pub(crate) fn note_attached(
        &mut self,
        session_id: &str,
        message: &str,
        paths: &[PathBuf],
    ) -> bool {
        let is_closed = self.spent_by_message.get(&key_of(session_id, message)) == Some(&true);
        if is_closed || self.has_attached(session_id, message, paths) {
            return false;
        }
        self.attached_by_message
            .entry(key_of(session_id, message))
            .or_default()
            .extend(paths.iter().cloned());
        true
    }

    pub(crate) fn close_messages(&mut self, session_id: &str, now_ms: i64) {
        self.closed_at.insert(session_id.to_string(), now_ms);
        for ((session, _), is_spent) in &mut self.spent_by_message {
            if session == session_id {
                *is_spent = true;
            }
        }
    }

    pub(crate) fn forget_session(&mut self, session_id: &str) {
        self.by_site.retain(|(session, _), _| session != session_id);
        self.spent_by_message
            .retain(|(session, _), _| session != session_id);
        self.attached_by_message
            .retain(|(session, _), _| session != session_id);
    }
}

impl BrowserRegistry {
    pub(crate) fn may_start(&self, session_id: &str, site: &str, start: Option<LendStart>) -> bool {
        start.is_none_or(|start| {
            self.with_answers(|answers, _| answers.may_start(session_id, site, start))
        })
    }

    pub(crate) fn note_start(
        &self,
        lend: &TabLend,
        start: Option<LendStart>,
        cover: Option<Cover>,
    ) {
        self.with_answers(|answers, lends| {
            match start {
                Some(LendStart::Hand) => {
                    answers.note(&lend.session_id, &lend.origin, SiteAnswer::Yes)
                }
                Some(LendStart::Level) => {
                    answers.note(&lend.session_id, &lend.origin, SiteAnswer::Level)
                }
                Some(LendStart::Earlier) | None => {}
            }
            let held = lends
                .get_mut(&lend.tab_id)
                .filter(|held| held.generation == lend.generation);
            if let Some(held) = held {
                held.cover = cover.and_then(|cover| answers.admit(&lend.session_id, cover));
            }
        });
    }

    pub(crate) fn spend_cover(&self, session_id: &str, message: &str) -> bool {
        self.with_answers(|answers, lends| {
            for lend in lends.values_mut() {
                let is_same = lend.session_id == session_id
                    && lend
                        .cover
                        .as_ref()
                        .is_some_and(|cover| cover.message == message);
                if is_same {
                    lend.cover = None;
                    lend.typed = 0;
                }
            }
            answers.spend(session_id, message)
        })
    }

    pub(crate) fn has_attached(&self, session_id: &str, message: &str, paths: &[PathBuf]) -> bool {
        self.with_answers(|answers, _| answers.has_attached(session_id, message, paths))
    }

    pub(crate) fn note_attached(&self, session_id: &str, message: &str, paths: &[PathBuf]) -> bool {
        self.with_answers(|answers, _| answers.note_attached(session_id, message, paths))
    }

    pub(crate) fn close_cover_of(&self, tab_id: &str) {
        self.with_answers(|answers, lends| {
            let Some(lend) = lends.get_mut(tab_id) else {
                return;
            };
            if let Some(cover) = lend.cover.take() {
                answers.spend(&lend.session_id, &cover.message);
            }
        });
    }

    pub(crate) fn close_saves(&self, session_id: &str, now_ms: i64) {
        self.with_answers(|answers, lends| {
            for lend in lends.values_mut() {
                if lend.session_id == session_id {
                    lend.cover = None;
                }
            }
            answers.close_messages(session_id, now_ms);
        });
    }

    pub(crate) fn refuse_site_of(&self, tab_id: &str) {
        self.with_answers(|answers, lends| {
            if let Some(lend) = lends.get(tab_id) {
                answers.note(&lend.session_id, &lend.origin, SiteAnswer::No);
            }
        });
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
        .with_answers(|answers, _| answers.note(&args.session_id, &args.site, SiteAnswer::No));
    Ok(())
}

pub(super) fn close_saves<R: Runtime>(
    caller: &Webview<R>,
    session_id: &str,
) -> Result<(), MessageError> {
    refuse_browser_caller(caller)?;
    caller
        .state::<BrowserRegistry>()
        .close_saves(session_id, now_ms());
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
    use crate::browser::act::press_words::SaveKind;

    const SITE: &str = "https://acme.test";

    fn cover(is_again: bool) -> Cover {
        Cover {
            message: "m1".into(),
            kind: SaveKind::Save,
            pages: vec![],
            files: vec![],
            is_again,
            said_at: 5,
        }
    }

    fn answer_in(answers: &SiteAnswers, session_id: &str) -> Option<SiteAnswer> {
        answers.of_session(session_id).first().map(|row| row.answer)
    }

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

    #[test]
    fn a_no_stands_until_a_yes_by_hand_and_a_start_by_level_never_changes_either() {
        let mut answers = SiteAnswers::default();
        answers.note("s1", SITE, SiteAnswer::Level);
        assert_eq!(answer_in(&answers, "s1"), Some(SiteAnswer::Level));
        answers.note("s1", SITE, SiteAnswer::No);
        answers.note("s1", SITE, SiteAnswer::Level);
        assert_eq!(answer_in(&answers, "s1"), Some(SiteAnswer::No));
        answers.note("s1", SITE, SiteAnswer::Yes);
        answers.note("s1", SITE, SiteAnswer::Level);
        assert_eq!(answer_in(&answers, "s1"), Some(SiteAnswer::Yes));
    }

    #[test]
    fn a_message_pays_for_one_save_whatever_the_agent_or_the_try() {
        let mut answers = SiteAnswers::default();
        assert!(answers.admit("s1", cover(false)).is_some());
        assert!(answers.admit("s1", cover(true)).is_some());

        assert!(answers.spend("s1", "m1"));

        assert!(!answers.spend("s1", "m1"));
        assert!(answers.admit("s1", cover(false)).is_none());
        assert!(answers.admit("s2", cover(false)).is_some());
        assert!(!answers.spend("s1", "m9"));
    }

    #[test]
    fn a_new_message_closes_every_save_of_the_ones_before_in_that_session_only() {
        let mut answers = SiteAnswers::default();
        answers.admit("s1", cover(false));
        answers.admit("s2", cover(false));

        answers.close_messages("s1", 9);

        assert!(!answers.spend("s1", "m1"));
        assert!(!answers.note_attached("s1", "m1", &[PathBuf::from("report.pdf")]));
        assert!(answers.admit("s1", cover(false)).is_none());
        assert!(answers.spend("s2", "m1"));
    }

    #[test]
    fn a_message_from_before_his_last_words_covers_nothing_even_when_it_was_never_seen() {
        let mut answers = SiteAnswers::default();
        answers.close_messages("s1", 9);

        assert!(answers.admit("s1", cover(false)).is_none());
        assert!(answers.admit("s2", cover(false)).is_some());
        let later = Cover {
            said_at: 9,
            ..cover(false)
        };
        assert!(answers.admit("s1", later).is_some());
    }

    #[test]
    fn a_message_an_earlier_run_of_the_app_already_used_covers_nothing() {
        let mut answers = SiteAnswers::default();

        assert!(answers.admit("s1", cover(true)).is_none());
        assert!(!answers.spend("s1", "m1"));
    }

    #[test]
    fn a_start_by_level_never_passes_a_no_and_an_earlier_yes_is_only_a_yes_by_hand() {
        let mut answers = SiteAnswers::default();
        let may = |answers: &SiteAnswers, start| answers.may_start("s1", SITE, start);
        assert!(may(&answers, LendStart::Level));
        assert!(!may(&answers, LendStart::Earlier));

        answers.note("s1", SITE, SiteAnswer::Level);
        assert!(may(&answers, LendStart::Level));
        assert!(!may(&answers, LendStart::Earlier));

        answers.note("s1", SITE, SiteAnswer::Yes);
        assert!(may(&answers, LendStart::Earlier));
        assert!(!answers.may_start("s1", "https://acme.test:8443", LendStart::Earlier));
        assert!(!answers.may_start("s1", "http://acme.test", LendStart::Earlier));
        assert!(!answers.may_start("s2", SITE, LendStart::Earlier));

        answers.note("s1", SITE, SiteAnswer::No);
        assert!(!may(&answers, LendStart::Level));
        assert!(!may(&answers, LendStart::Earlier));
        assert!(may(&answers, LendStart::Hand));
    }
}
