use super::Segment;
use crate::meeting_recorder::capture::Channel;

pub(crate) const NEAR_GAP_MS: u64 = 3_000;
pub(crate) const IDENTICAL_GAP_MS: u64 = 5_000;
pub(crate) const ADJACENT_GAP_MS: u64 = 1_000;
pub(crate) const COVERED_SHARE: f32 = 0.75;
pub(crate) const MIN_WORDS: usize = 4;
pub(crate) const MIN_CONTENT_WORDS: usize = 3;
pub(crate) const REACH_MS: u64 = IDENTICAL_GAP_MS;

const STOPWORDS: &[&str] = &[
    "a", "an", "the", "and", "or", "but", "so", "to", "of", "in", "on", "at", "for", "with", "is",
    "are", "was", "were", "be", "it", "its", "this", "that", "these", "those", "i", "you", "we",
    "he", "she", "they", "me", "my", "your", "our", "us", "let", "do", "does", "did", "have",
    "has", "had", "will", "would", "can", "could", "just", "yes", "no", "right", "okay", "ok",
    "um", "uh", "oh", "well", "very", "not", "if", "then", "as", "by", "from", "up", "out", "il",
    "lo", "la", "le", "gli", "un", "uno", "una", "e", "ed", "o", "ma", "che", "di", "da", "con",
    "su", "per", "tra", "fra", "è", "sono", "ho", "hai", "ha", "abbiamo", "si", "mi", "ti", "ci",
    "non", "sì", "allora", "quindi", "poi",
];

#[derive(Debug, PartialEq, Eq)]
pub(crate) struct Plan {
    pub kept: Vec<Segment>,
    pub removed: Vec<usize>,
}

struct Heard<'a> {
    segment: &'a Segment,
    words: Vec<String>,
    is_new: bool,
}

pub(crate) fn words_of(text: &str) -> Vec<String> {
    text.to_lowercase()
        .split(|character: char| !character.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .map(str::to_string)
        .collect()
}

fn content_of(words: &[String]) -> Vec<&str> {
    words
        .iter()
        .map(String::as_str)
        .filter(|word| !STOPWORDS.contains(word))
        .collect()
}

fn gap_ms(first: &Segment, second: &Segment) -> u64 {
    let latest_start = first.start_ms.max(second.start_ms);
    let earliest_end = first.end_ms.min(second.end_ms);
    latest_start.saturating_sub(earliest_end)
}

fn in_order_matches(mic: &[&str], call: &[&str]) -> usize {
    let mut row = vec![0_usize; call.len() + 1];
    for mic_word in mic {
        let mut diagonal = 0;
        for (column, call_word) in call.iter().enumerate() {
            let above = row[column + 1];
            let skipped = above.max(row[column]);
            row[column + 1] = skipped.max(usize::from(mic_word == call_word) * (diagonal + 1));
            diagonal = above;
        }
    }
    row[call.len()]
}

fn runs_of<'a, 'b>(near: &[&'b Heard<'a>]) -> Vec<Vec<&'b Heard<'a>>> {
    let mut runs: Vec<Vec<&Heard>> = Vec::new();
    for heard in near {
        let is_adjacent = runs
            .last()
            .and_then(|run| run.last())
            .is_some_and(|last| gap_ms(last.segment, heard.segment) <= ADJACENT_GAP_MS);
        match runs.last_mut() {
            Some(run) if is_adjacent => run.push(heard),
            _ => runs.push(vec![*heard]),
        }
    }
    let singles: Vec<Vec<&Heard>> = near.iter().map(|heard| vec![*heard]).collect();
    runs.into_iter().chain(singles).collect()
}

fn is_echo_of(mic: &Heard, calls: &[Heard]) -> bool {
    if mic.words.len() < MIN_WORDS {
        return false;
    }
    let is_identical = calls.iter().any(|heard| {
        heard.words == mic.words
            && gap_ms(mic.segment, heard.segment) <= IDENTICAL_GAP_MS
            && (mic.is_new || heard.is_new)
    });
    if is_identical {
        return true;
    }
    let content = content_of(&mic.words);
    if content.len() < MIN_CONTENT_WORDS {
        return false;
    }
    let mut near: Vec<&Heard> = calls
        .iter()
        .filter(|heard| gap_ms(mic.segment, heard.segment) <= NEAR_GAP_MS)
        .collect();
    near.sort_by_key(|heard| heard.segment.time_key());
    let share = (content.len() as f32 * COVERED_SHARE).ceil() as usize;
    let needed = share.max(MIN_CONTENT_WORDS);
    runs_of(&near).iter().any(|run| {
        let is_judged_now = mic.is_new || run.iter().any(|heard| heard.is_new);
        let call_words: Vec<&str> = run
            .iter()
            .flat_map(|heard| content_of(&heard.words))
            .collect();
        is_judged_now && in_order_matches(&content, &call_words) >= needed
    })
}

fn heard_of(segment: &Segment, is_new: bool) -> Heard<'_> {
    Heard {
        segment,
        words: words_of(&segment.text),
        is_new,
    }
}

pub(crate) fn dedupe(held: &[Segment], incoming: Vec<Segment>) -> Plan {
    let calls: Vec<Heard> = held
        .iter()
        .map(|segment| heard_of(segment, false))
        .chain(incoming.iter().map(|segment| heard_of(segment, true)))
        .filter(|heard| heard.segment.channel == Channel::System)
        .collect();
    let removed = held
        .iter()
        .enumerate()
        .filter(|(_, segment)| segment.channel == Channel::Mic)
        .filter(|(_, segment)| is_echo_of(&heard_of(segment, false), &calls))
        .map(|(index, _)| index)
        .collect();
    let kept = incoming
        .iter()
        .filter(|segment| {
            segment.channel == Channel::System || !is_echo_of(&heard_of(segment, true), &calls)
        })
        .cloned()
        .collect();
    Plan { kept, removed }
}

#[cfg(test)]
mod tests {
    use super::*;

    const BOOKED: &str = "let us book the Harborline review for Monday";

    fn line(channel: Channel, start_ms: u64, end_ms: u64, text: &str) -> Segment {
        Segment {
            channel,
            start_ms,
            end_ms,
            text: text.to_string(),
        }
    }

    fn mic(start_ms: u64, text: &str) -> Segment {
        line(Channel::Mic, start_ms, start_ms + 3_000, text)
    }

    fn call(start_ms: u64, text: &str) -> Segment {
        line(Channel::System, start_ms, start_ms + 3_000, text)
    }

    fn texts(lines: &[Segment]) -> Vec<&str> {
        lines.iter().map(|segment| segment.text.as_str()).collect()
    }

    fn is_dropped_mic_second(call_line: Segment, mic_line: Segment) -> bool {
        dedupe(&[call_line], vec![mic_line]).kept.is_empty()
    }

    fn is_dropped_call_second(call_line: Segment, mic_line: Segment) -> bool {
        dedupe(&[mic_line], vec![call_line]).removed == [0]
    }

    fn is_dropped_either_order(call_line: Segment, mic_line: Segment) -> bool {
        let first = is_dropped_mic_second(call_line.clone(), mic_line.clone());
        let second = is_dropped_call_second(call_line, mic_line);
        assert_eq!(first, second, "the verdict follows the write order");
        first
    }

    #[test]
    fn words_ignore_case_punctuation_and_spacing() {
        assert_eq!(
            words_of("  Let us,  BOOK!  the review... "),
            ["let", "us", "book", "the", "review"]
        );
    }

    #[test]
    fn an_exact_echo_of_a_held_call_line_is_dropped() {
        let held = [call(
            10_000,
            "Let us book the Harborline review for Monday.",
        )];
        let plan = dedupe(&held, vec![mic(10_200, BOOKED)]);
        assert!(plan.kept.is_empty());
        assert!(plan.removed.is_empty());
    }

    #[test]
    fn a_near_echo_one_word_off_is_dropped() {
        let held = [call(10_000, BOOKED)];
        let plan = dedupe(
            &held,
            vec![mic(10_300, "let us book the Harborline review for Mondays")],
        );
        assert!(plan.kept.is_empty());
    }

    #[test]
    fn an_echo_split_in_two_adjacent_call_lines_is_dropped() {
        let held = [
            call(10_000, "let us book the Harborline"),
            call(12_000, "review for Monday"),
        ];
        let plan = dedupe(&held, vec![mic(10_100, BOOKED)]);
        assert!(plan.kept.is_empty());
    }

    #[test]
    fn content_split_over_two_calls_that_are_not_adjacent_is_kept() {
        let held = [
            call(10_000, "book the Harborline"),
            call(15_500, "review Monday"),
        ];
        let plan = dedupe(&held, vec![mic(13_000, "book Harborline review Monday")]);
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn double_talk_with_new_words_is_kept() {
        let held = [call(10_000, "we ship the ledger-core change on Monday")];
        let plan = dedupe(
            &held,
            vec![mic(
                10_500,
                "sorry to cut in but notify-relay still needs a review first",
            )],
        );
        assert_eq!(
            texts(&plan.kept),
            ["sorry to cut in but notify-relay still needs a review first"]
        );
    }

    #[test]
    fn a_mic_line_that_only_partly_overlaps_is_kept_whole() {
        let held = [call(10_000, "book the Harborline review")];
        let plan = dedupe(
            &held,
            vec![mic(
                10_000,
                "book the Harborline review and I will send the Acme notes tonight",
            )],
        );
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn the_same_words_far_from_the_call_line_are_kept() {
        let held = [call(10_000, BOOKED)];
        let plan = dedupe(&held, vec![mic(60_000, BOOKED)]);
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn a_short_reply_is_kept_at_the_same_moment_as_the_call_line() {
        for reply in ["okay", "yes", "thank you", "sounds good"] {
            let held = [call(10_000, reply)];
            let plan = dedupe(&held, vec![mic(10_000, reply)]);
            assert_eq!(plan.kept.len(), 1, "{reply}");
        }
    }

    #[test]
    fn a_short_reply_four_seconds_after_the_call_line_is_kept() {
        let held = [call(10_000, "sounds good")];
        let plan = dedupe(&held, vec![mic(17_000, "sounds good")]);
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn a_short_owner_line_is_not_deleted_by_a_late_call_line() {
        let held = [mic(10_000, "okay")];
        let plan = dedupe(&held, vec![call(10_500, "okay")]);
        assert!(plan.removed.is_empty());
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn an_owner_read_back_made_of_few_content_words_is_kept() {
        let held = [call(
            10_000,
            "so we ship the ledger-core change on Friday at ten",
        )];
        let plan = dedupe(&held, vec![mic(10_200, "so Friday at ten, right")]);
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn an_owner_line_of_function_words_next_to_a_long_call_line_is_kept() {
        let held = [call(
            10_000,
            "yes so we can do that and then we will see what the team has",
        )];
        let plan = dedupe(&held, vec![mic(10_000, "yes so we can do that and then")]);
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn the_same_content_words_in_another_order_are_kept() {
        let held = [call(10_000, "the budget review moves Monday after Friday")];
        let plan = dedupe(
            &held,
            vec![mic(10_000, "Friday after Monday moves budget review")],
        );
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn a_held_mic_line_is_not_judged_again_when_only_held_calls_are_near() {
        let held = [call(10_000, BOOKED), mic(10_200, BOOKED)];
        let plan = dedupe(&held, vec![call(60_000, "next topic is payments-api")]);
        assert!(plan.removed.is_empty());
    }

    #[test]
    fn a_late_call_line_removes_the_held_mic_echo_and_keeps_the_rest() {
        let held = [
            mic(10_100, BOOKED),
            mic(40_000, "my own question about Cascadia"),
        ];
        let plan = dedupe(
            &held,
            vec![call(10_000, "Let us book the Harborline review for Monday")],
        );
        assert_eq!(plan.removed, [0]);
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn a_call_line_is_never_dropped() {
        let held = [mic(10_000, BOOKED)];
        let plan = dedupe(&held, vec![call(10_000, BOOKED)]);
        assert_eq!(plan.kept.len(), 1);
        assert_eq!(plan.removed, [0]);
    }

    #[test]
    fn the_near_gap_edge_is_three_seconds() {
        let fuzzy = "let us book the Harborline review for Mondays";
        assert!(is_dropped_either_order(
            call(10_000, BOOKED),
            mic(16_000, fuzzy)
        ));
        assert!(!is_dropped_either_order(
            call(10_000, BOOKED),
            mic(16_001, fuzzy)
        ));
    }

    #[test]
    fn the_identical_gap_edge_is_five_seconds() {
        assert!(is_dropped_either_order(
            call(10_000, BOOKED),
            mic(18_000, BOOKED)
        ));
        assert!(!is_dropped_either_order(
            call(10_000, BOOKED),
            mic(18_001, BOOKED)
        ));
    }

    #[test]
    fn the_adjacent_gap_edge_is_one_second() {
        let first = call(10_000, "let us book the Harborline");
        let join = |gap: u64| {
            let second = call(13_000 + gap, "review for Monday");
            let held = [first.clone(), second];
            dedupe(&held, vec![mic(12_000, BOOKED)]).kept.is_empty()
        };
        assert!(join(1_000));
        assert!(!join(1_001));
    }

    #[test]
    fn three_of_four_content_words_drop_and_two_of_four_stay() {
        assert!(is_dropped_either_order(
            call(10_000, BOOKED),
            mic(10_000, "let us book the Harborline review for Mondays")
        ));
        assert!(!is_dropped_either_order(
            call(10_000, BOOKED),
            mic(10_000, "let us book the Harborline reviews for Mondays")
        ));
    }

    #[test]
    fn three_content_words_need_all_three_and_two_never_count() {
        let held = "book the Harborline review today";
        assert!(is_dropped_either_order(
            call(10_000, held),
            mic(10_000, "book the Harborline review")
        ));
        assert!(!is_dropped_either_order(
            call(10_000, held),
            mic(10_000, "book the Harborline reviews")
        ));
        assert!(!is_dropped_either_order(
            call(10_000, held),
            mic(10_000, "so book the Harborline")
        ));
    }

    #[test]
    fn the_word_count_edge_is_four_words() {
        assert!(!is_dropped_either_order(
            call(10_000, "book Harborline review"),
            mic(10_000, "book Harborline review")
        ));
        assert!(is_dropped_either_order(
            call(10_000, "book the Harborline review"),
            mic(10_000, "book the Harborline review")
        ));
    }
}
