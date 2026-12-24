#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Heard {
    pub committed: String,
    pub pending_words: String,
}

#[derive(Debug, Default)]
pub(crate) struct Commits {
    previous: Vec<String>,
    committed: Vec<String>,
}

fn key_of(word: &str) -> String {
    word.trim_matches(|c: char| !c.is_alphanumeric())
        .to_lowercase()
}

fn agree(left: &[String], right: &[String]) -> usize {
    left.iter()
        .zip(right)
        .take_while(|(a, b)| key_of(a) == key_of(b))
        .count()
}

impl Commits {
    pub(crate) fn advance(&mut self, text: &str) -> Heard {
        let words: Vec<String> = text.split_whitespace().map(str::to_string).collect();
        let held = self.committed.len();
        let is_kept = agree(&self.committed, &words) == held;
        let sure = agree(&self.previous, &words);
        if is_kept && sure > held {
            self.committed.extend_from_slice(&words[held..sure]);
        }
        let pending_words = words
            .get(self.committed.len()..)
            .unwrap_or_default()
            .join(" ");
        self.previous = words;
        Heard {
            committed: self.committed.join(" "),
            pending_words,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::Commits;

    #[test]
    fn the_first_partial_commits_nothing_and_holds_every_word_as_pending() {
        let mut commits = Commits::default();
        let heard = commits.advance("apri la sessione");
        assert_eq!(heard.committed, "");
        assert_eq!(heard.pending_words, "apri la sessione");
    }

    #[test]
    fn two_partials_that_agree_commit_the_shared_words_from_the_start() {
        let mut commits = Commits::default();
        commits.advance("apri la sessione di");
        let heard = commits.advance("apri la sessione di payments");
        assert_eq!(heard.committed, "apri la sessione di");
        assert_eq!(heard.pending_words, "payments");
    }

    #[test]
    fn a_changed_later_word_does_not_move_the_committed_prefix() {
        let mut commits = Commits::default();
        commits.advance("apri la sessione");
        commits.advance("apri la sessione di");
        let before = commits.advance("apri la sessione di payments");
        let after = commits.advance("apri la sezione di payments api");
        assert_eq!(before.committed, "apri la sessione di");
        assert_eq!(after.committed, before.committed);
        assert_eq!(after.pending_words, "payments api");
    }

    #[test]
    fn a_word_that_changes_before_it_is_agreed_twice_never_commits() {
        let mut commits = Commits::default();
        commits.advance("merge la pr");
        let heard = commits.advance("mergia la pr");
        assert_eq!(heard.committed, "");
        assert_eq!(heard.pending_words, "mergia la pr");
    }

    #[test]
    fn case_and_punctuation_do_not_break_agreement() {
        let mut commits = Commits::default();
        commits.advance("Apri, la sessione");
        let heard = commits.advance("apri la sessione.");
        assert_eq!(heard.committed, "apri la sessione.");
        assert_eq!(heard.pending_words, "");
    }

    #[test]
    fn a_shorter_partial_keeps_what_was_committed_and_holds_no_pending() {
        let mut commits = Commits::default();
        commits.advance("apri la sessione");
        commits.advance("apri la sessione");
        let heard = commits.advance("apri la");
        assert_eq!(heard.committed, "apri la sessione");
        assert_eq!(heard.pending_words, "");
    }

    #[test]
    fn growth_after_a_disagreement_never_appends_to_a_different_prefix() {
        let mut commits = Commits::default();
        commits.advance("apri la sessione");
        commits.advance("apri la sessione");
        commits.advance("chiudi il tab ora");
        let heard = commits.advance("chiudi il tab ora");
        assert_eq!(heard.committed, "apri la sessione");
        assert_eq!(heard.pending_words, "ora");
    }
}
