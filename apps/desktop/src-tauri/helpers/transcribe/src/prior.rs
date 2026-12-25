use crate::guard::normalized;

pub const LEAVE_STREAK: u8 = 2;

#[derive(Debug, Default, Clone, PartialEq)]
pub struct Prior {
    language: Option<String>,
    challenger: Option<String>,
    streak: u8,
    is_loose: bool,
    hint: Option<String>,
}

impl Prior {
    pub fn language(&self) -> Option<&str> {
        self.language.as_deref()
    }

    pub fn seed(&mut self, settled: &str) {
        let is_new = self.hint.as_deref() != Some(settled);
        self.hint = Some(settled.to_string());
        let is_held = self.language.as_deref() == Some(settled);
        if self.language.is_some() && (is_held || !is_new) {
            return;
        }
        self.language = Some(settled.to_string());
        self.challenger = None;
        self.streak = 0;
        self.is_loose = true;
    }

    pub fn rest(&mut self) {
        self.challenger = None;
        self.streak = 0;
        self.is_loose = self.language.is_some();
    }

    fn leave_streak(&self) -> u8 {
        match self.is_loose {
            true => 1,
            false => LEAVE_STREAK,
        }
    }

    pub fn settle(&mut self, heard: &str, is_confident: bool) {
        let Some(current) = self.language.as_deref() else {
            if is_confident {
                self.language = Some(heard.to_string());
            }
            return;
        };
        if current == heard {
            if is_confident {
                self.challenger = None;
                self.streak = 0;
                self.is_loose = false;
            }
            return;
        }
        if !is_confident {
            return;
        }
        if self.challenger.as_deref() == Some(heard) {
            self.streak += 1;
        } else {
            self.challenger = Some(heard.to_string());
            self.streak = 1;
        }
        if self.streak >= self.leave_streak() {
            self.language = Some(heard.to_string());
            self.challenger = None;
            self.streak = 0;
            self.is_loose = false;
        }
    }
}

pub fn vocabulary_hits(text: &str, vocabulary: &[String]) -> usize {
    let heard = format!(" {} ", normalized(text));
    vocabulary
        .iter()
        .map(|entry| normalized(entry))
        .filter(|entry| !entry.is_empty() && heard.contains(&format!(" {entry} ")))
        .count()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_first_sure_phrase_sets_the_prior() {
        let mut prior = Prior::default();
        assert_eq!(prior.language(), None);
        prior.settle("it", true);
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn an_unsure_first_phrase_leaves_the_prior_empty() {
        let mut prior = Prior::default();
        prior.settle("es", false);
        assert_eq!(prior.language(), None);
        prior.settle("it", true);
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn the_same_seed_never_replaces_what_was_heard_after_it() {
        let mut prior = Prior::default();
        prior.seed("en");
        assert_eq!(prior.language(), Some("en"));
        prior.settle("it", true);
        prior.seed("en");
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn a_new_seed_from_another_workspace_replaces_the_prior_until_a_sure_phrase() {
        let mut prior = Prior::default();
        prior.seed("en");
        prior.settle("en", true);
        prior.seed("it");
        assert_eq!(prior.language(), Some("it"));
        prior.settle("en", true);
        assert_eq!(prior.language(), Some("en"));
    }

    #[test]
    fn a_seed_that_agrees_with_the_prior_leaves_it_as_firm_as_it_was() {
        let mut prior = Prior::default();
        prior.seed("en");
        prior.settle("it", true);
        prior.settle("it", true);
        prior.seed("it");
        prior.settle("en", true);
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn one_confident_phrase_in_another_language_never_moves_the_prior() {
        let mut prior = Prior::default();
        prior.settle("it", true);
        prior.settle("en", true);
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn two_confident_phrases_in_a_row_move_the_prior() {
        let mut prior = Prior::default();
        prior.settle("it", true);
        prior.settle("en", true);
        prior.settle("en", true);
        assert_eq!(prior.language(), Some("en"));
    }

    #[test]
    fn a_phrase_in_the_prior_language_resets_the_streak() {
        let mut prior = Prior::default();
        prior.settle("it", true);
        prior.settle("en", true);
        prior.settle("it", true);
        prior.settle("en", true);
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn an_unsure_phrase_in_another_language_counts_for_nothing() {
        let mut prior = Prior::default();
        prior.settle("it", true);
        prior.settle("en", false);
        prior.settle("en", false);
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn coming_back_takes_as_many_sure_phrases_as_leaving() {
        let mut prior = Prior::default();
        prior.settle("it", true);
        prior.settle("en", true);
        prior.settle("en", true);
        assert_eq!(prior.language(), Some("en"));
        prior.settle("it", true);
        assert_eq!(prior.language(), Some("en"));
        prior.settle("it", true);
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn an_unsure_phrase_in_the_prior_language_does_not_reset_the_streak() {
        let mut prior = Prior::default();
        prior.settle("en", true);
        prior.settle("it", true);
        prior.settle("en", false);
        prior.settle("it", true);
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn a_language_saved_before_a_restart_leaves_on_the_first_sure_phrase() {
        let mut prior = Prior::default();
        prior.seed("en");
        prior.settle("it", true);
        assert_eq!(prior.language(), Some("it"));
        prior.settle("en", true);
        assert_eq!(prior.language(), Some("it"));
    }

    #[test]
    fn a_seeded_language_confirmed_by_a_sure_phrase_is_held_as_usual() {
        let mut prior = Prior::default();
        prior.seed("en");
        prior.settle("en", true);
        prior.settle("it", true);
        assert_eq!(prior.language(), Some("en"));
    }

    #[test]
    fn after_a_rest_the_first_sure_phrase_moves_the_prior() {
        let mut prior = Prior::default();
        prior.settle("en", true);
        prior.settle("it", true);
        prior.rest();
        prior.settle("it", true);
        assert_eq!(prior.language(), Some("it"));
        prior.settle("en", true);
        assert_eq!(prior.language(), Some("it"));
        let mut empty = Prior::default();
        empty.rest();
        empty.settle("es", false);
        assert_eq!(empty.language(), None);
    }

    #[test]
    fn hits_count_whole_vocabulary_entries_with_hyphens_folded() {
        let vocabulary: Vec<String> = ["merge", "ledger-core", "payments-api", " "]
            .iter()
            .map(|word| word.to_string())
            .collect();
        assert_eq!(
            vocabulary_hits("Merge la PR di Ledger core.", &vocabulary),
            2
        );
        assert_eq!(vocabulary_hits("emerge ledger", &vocabulary), 0);
        assert_eq!(vocabulary_hits("anything", &[]), 0);
    }
}
