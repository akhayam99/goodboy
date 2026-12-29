use serde::Deserialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TaskState {
    Open,
    Done,
    All,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct TaskSearch {
    pub phrases: Vec<Vec<String>>,
    pub state: TaskState,
    pub is_mine: bool,
}

fn plain_word(word: &str) -> String {
    word.chars().filter(|c| c.is_alphanumeric()).collect()
}

impl TaskSearch {
    pub(crate) fn plain_phrases(&self) -> Vec<Vec<String>> {
        self.phrases
            .iter()
            .map(|words| {
                words
                    .iter()
                    .map(|word| plain_word(word))
                    .filter(|word| !word.is_empty())
                    .collect::<Vec<String>>()
            })
            .filter(|words| !words.is_empty())
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_state_reads_the_words_the_app_sends() {
        let states: Vec<TaskState> =
            serde_json::from_value(serde_json::json!(["open", "done", "all"])).unwrap();
        assert_eq!(states, [TaskState::Open, TaskState::Done, TaskState::All]);
    }

    #[test]
    fn a_word_keeps_its_letters_and_digits_only() {
        let search = TaskSearch {
            phrases: vec![
                vec!["card\" OR key = \"X".to_string(), "*".to_string()],
                vec!["()".to_string()],
            ],
            state: TaskState::All,
            is_mine: false,
        };
        assert_eq!(search.plain_phrases(), vec![vec!["cardORkeyX".to_string()]]);
    }
}
