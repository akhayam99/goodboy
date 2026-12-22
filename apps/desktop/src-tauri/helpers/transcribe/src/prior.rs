use crate::guard::normalized;

pub const LEAVE_STREAK: u8 = 2;

#[derive(Debug, Default, Clone, PartialEq)]
pub struct Prior {
    language: Option<String>,
    challenger: Option<String>,
    streak: u8,
}

impl Prior {
    pub fn language(&self) -> Option<&str> {
        self.language.as_deref()
    }

    pub fn seed(&mut self, settled: &str) {
        if self.language.is_none() {
            self.language = Some(settled.to_string());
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
            self.challenger = None;
            self.streak = 0;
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
        if self.streak >= LEAVE_STREAK {
            self.language = Some(heard.to_string());
            self.challenger = None;
            self.streak = 0;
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
    fn a_seed_fills_an_empty_prior_and_never_replaces_a_set_one() {
        let mut prior = Prior::default();
        prior.seed("en");
        assert_eq!(prior.language(), Some("en"));
        prior.seed("it");
        assert_eq!(prior.language(), Some("en"));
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
