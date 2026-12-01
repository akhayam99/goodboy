use std::collections::HashMap;

use super::Segment;
use crate::meeting_recorder::capture::Channel;

pub(crate) const NEAR_GAP_MS: u64 = 3_000;
pub(crate) const IDENTICAL_GAP_MS: u64 = 5_000;
pub(crate) const COVERED_SHARE: f32 = 0.75;
pub(crate) const REACH_MS: u64 = IDENTICAL_GAP_MS;

#[derive(Debug, PartialEq, Eq)]
pub(crate) struct Plan {
    pub kept: Vec<Segment>,
    pub removed: Vec<usize>,
}

struct Heard<'a> {
    segment: &'a Segment,
    words: Vec<String>,
}

pub(crate) fn words_of(text: &str) -> Vec<String> {
    text.to_lowercase()
        .split(|character: char| !character.is_alphanumeric())
        .filter(|word| !word.is_empty())
        .map(str::to_string)
        .collect()
}

fn gap_ms(first: &Segment, second: &Segment) -> u64 {
    let latest_start = first.start_ms.max(second.start_ms);
    let earliest_end = first.end_ms.min(second.end_ms);
    latest_start.saturating_sub(earliest_end)
}

fn covered_words(mic: &[String], pool: &[&Heard]) -> usize {
    let mut available: HashMap<&str, usize> = HashMap::new();
    for heard in pool {
        for word in &heard.words {
            *available.entry(word.as_str()).or_insert(0) += 1;
        }
    }
    mic.iter()
        .filter(|word| match available.get_mut(word.as_str()) {
            Some(left) if *left > 0 => {
                *left -= 1;
                true
            }
            _ => false,
        })
        .count()
}

fn is_echo_of(mic: &Segment, calls: &[Heard]) -> bool {
    let words = words_of(&mic.text);
    if words.is_empty() {
        return false;
    }
    let is_identical = calls
        .iter()
        .any(|heard| heard.words == words && gap_ms(mic, heard.segment) <= IDENTICAL_GAP_MS);
    if is_identical {
        return true;
    }
    if words.len() < 2 {
        return false;
    }
    let near: Vec<&Heard> = calls
        .iter()
        .filter(|heard| gap_ms(mic, heard.segment) <= NEAR_GAP_MS)
        .collect();
    let needed = (words.len() as f32 * COVERED_SHARE).ceil() as usize;
    covered_words(&words, &near) >= needed
}

pub(crate) fn dedupe(held: &[Segment], incoming: Vec<Segment>) -> Plan {
    let calls: Vec<Heard> = held
        .iter()
        .chain(incoming.iter())
        .filter(|segment| segment.channel == Channel::System)
        .map(|segment| Heard {
            segment,
            words: words_of(&segment.text),
        })
        .collect();
    let removed = held
        .iter()
        .enumerate()
        .filter(|(_, segment)| segment.channel == Channel::Mic && is_echo_of(segment, &calls))
        .map(|(index, _)| index)
        .collect();
    let kept = incoming
        .iter()
        .filter(|segment| segment.channel == Channel::System || !is_echo_of(segment, &calls))
        .cloned()
        .collect();
    Plan { kept, removed }
}

#[cfg(test)]
mod tests {
    use super::*;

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

    #[test]
    fn words_ignore_case_punctuation_and_spacing() {
        assert_eq!(
            words_of("  Thanks,  EVERYONE!  See you... "),
            ["thanks", "everyone", "see", "you"]
        );
    }

    #[test]
    fn an_exact_echo_of_a_held_call_line_is_dropped() {
        let held = [call(10_000, "Thanks everyone, see you tomorrow.")];
        let plan = dedupe(&held, vec![mic(10_200, "thanks everyone see you tomorrow")]);
        assert!(plan.kept.is_empty());
        assert!(plan.removed.is_empty());
    }

    #[test]
    fn a_near_echo_one_word_off_is_dropped() {
        let held = [call(10_000, "Let us review the Northwind budget on Friday")];
        let plan = dedupe(
            &held,
            vec![mic(10_300, "let us review the Northwind budget on Fridays")],
        );
        assert!(plan.kept.is_empty());
    }

    #[test]
    fn an_echo_split_in_two_call_lines_is_dropped() {
        let held = [
            call(10_000, "Thanks everyone"),
            call(12_000, "see you tomorrow"),
        ];
        let plan = dedupe(&held, vec![mic(10_100, "thanks everyone see you tomorrow")]);
        assert!(plan.kept.is_empty());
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
        let held = [call(10_000, "see you tomorrow")];
        let plan = dedupe(
            &held,
            vec![mic(
                10_000,
                "see you tomorrow and I will send the Acme notes tonight",
            )],
        );
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn the_same_words_far_from_the_call_line_are_kept() {
        let held = [call(10_000, "thanks everyone see you tomorrow")];
        let plan = dedupe(&held, vec![mic(60_000, "thanks everyone see you tomorrow")]);
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn an_identical_line_within_five_seconds_never_survives_even_when_short() {
        let held = [call(10_000, "Okay.")];
        let near = dedupe(&held, vec![mic(13_000, "okay")]);
        assert!(near.kept.is_empty());
        let far = dedupe(&held, vec![mic(30_000, "okay")]);
        assert_eq!(far.kept.len(), 1);
    }

    #[test]
    fn a_short_line_that_is_not_identical_is_kept() {
        let held = [call(10_000, "okay thanks")];
        let plan = dedupe(&held, vec![mic(10_000, "okay")]);
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn a_late_call_line_removes_the_held_mic_echo_and_keeps_the_rest() {
        let held = [
            mic(10_100, "thanks everyone see you tomorrow"),
            mic(40_000, "my own question about Cascadia"),
        ];
        let plan = dedupe(
            &held,
            vec![call(10_000, "Thanks everyone, see you tomorrow")],
        );
        assert_eq!(plan.removed, [0]);
        assert_eq!(plan.kept.len(), 1);
    }

    #[test]
    fn a_call_line_is_never_dropped() {
        let held = [mic(10_000, "thanks everyone see you tomorrow")];
        let plan = dedupe(
            &held,
            vec![call(10_000, "thanks everyone see you tomorrow")],
        );
        assert_eq!(plan.kept.len(), 1);
        assert_eq!(plan.removed, [0]);
    }
}
