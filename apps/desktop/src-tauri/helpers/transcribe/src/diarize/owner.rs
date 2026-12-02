use super::cluster::Turn;

pub const MIN_OWNER_MS: u64 = 20_000;
pub const MIN_ROOM_SPAN_MS: u64 = 2_000;
pub const MIN_ROOM_VOICE_MS: u64 = 6_000;
pub const ROOM_SPEAKER: u8 = 0;
const OWNER_MARGIN_NUM: u64 = 3;
const OWNER_MARGIN_DEN: u64 = 2;

fn length_of(span: &Turn) -> u64 {
    span.end_ms - span.start_ms
}

fn totals_of(spans: &[Turn]) -> Vec<u64> {
    let clusters = spans
        .iter()
        .map(|span| usize::from(span.speaker) + 1)
        .max()
        .unwrap_or(0);
    let mut totals = vec![0_u64; clusters];
    for span in spans {
        totals[usize::from(span.speaker)] += length_of(span);
    }
    totals
}

fn owner_of(totals: &[u64]) -> Option<usize> {
    let mut ranked: Vec<(usize, u64)> = totals.iter().copied().enumerate().collect();
    ranked.sort_by(|left, right| right.1.cmp(&left.1).then(left.0.cmp(&right.0)));
    let (owner, most) = *ranked.first()?;
    let next = ranked.get(1).map_or(0, |(_, ms)| *ms);
    let is_clear = most * OWNER_MARGIN_DEN >= next * OWNER_MARGIN_NUM;
    match most >= MIN_OWNER_MS && is_clear {
        true => Some(owner),
        false => None,
    }
}

pub fn room_of(spans: &[Turn]) -> Vec<Turn> {
    let totals = totals_of(spans);
    let Some(owner) = owner_of(&totals) else {
        return Vec::new();
    };
    let mut room: Vec<Turn> = Vec::new();
    for span in spans {
        let voice = usize::from(span.speaker);
        let is_far = voice != owner
            && totals[voice] >= MIN_ROOM_VOICE_MS
            && length_of(span) >= MIN_ROOM_SPAN_MS;
        if !is_far {
            continue;
        }
        match room.last_mut() {
            Some(last) if span.start_ms <= last.end_ms => {
                last.end_ms = last.end_ms.max(span.end_ms)
            }
            _ => room.push(Turn {
                start_ms: span.start_ms,
                end_ms: span.end_ms,
                speaker: ROOM_SPEAKER,
            }),
        }
    }
    room
}

#[cfg(test)]
mod tests {
    use super::*;

    fn span(start_s: u64, end_s: u64, speaker: u8) -> Turn {
        Turn {
            start_ms: start_s * 1_000,
            end_ms: end_s * 1_000,
            speaker,
        }
    }

    #[test]
    fn a_voice_that_is_not_the_largest_is_the_room() {
        let spans = [
            span(0, 12, 0),
            span(12, 20, 1),
            span(20, 32, 0),
            span(32, 40, 0),
        ];
        let room = room_of(&spans);
        assert_eq!(room, vec![span(12, 20, ROOM_SPEAKER)]);
    }

    #[test]
    fn until_the_owner_has_twenty_seconds_everything_stays_with_the_owner() {
        let spans = [span(0, 8, 0), span(8, 16, 1), span(16, 19, 0)];
        assert!(room_of(&spans).is_empty());
    }

    #[test]
    fn a_far_span_under_two_seconds_is_never_relabelled() {
        let spans = [
            span(0, 30, 0),
            Turn {
                start_ms: 30_000,
                end_ms: 31_900,
                speaker: 1,
            },
            span(32, 40, 1),
        ];
        let room = room_of(&spans);
        assert_eq!(room, vec![span(32, 40, ROOM_SPEAKER)]);
    }

    #[test]
    fn a_far_voice_with_under_six_seconds_in_all_stays_with_the_owner() {
        let spans = [span(0, 30, 0), span(30, 34, 1), span(34, 60, 0)];
        assert!(room_of(&spans).is_empty());
    }

    #[test]
    fn spans_of_the_room_that_touch_become_one_turn() {
        let spans = [
            span(0, 30, 0),
            span(30, 34, 1),
            span(34, 38, 2),
            span(40, 60, 0),
            span(60, 64, 1),
            span(64, 69, 2),
        ];
        let room = room_of(&spans);
        assert_eq!(
            room,
            vec![span(30, 38, ROOM_SPEAKER), span(60, 69, ROOM_SPEAKER)]
        );
    }

    #[test]
    fn two_voices_close_in_size_give_no_room_so_nobody_is_called_the_owner() {
        let spans = [span(0, 30, 0), span(30, 56, 1)];
        assert!(room_of(&spans).is_empty());
    }

    #[test]
    fn a_tie_gives_no_room_whichever_voice_spoke_first() {
        let spans = [span(0, 30, 1), span(30, 60, 0)];
        assert!(room_of(&spans).is_empty());
        let reversed = [span(0, 30, 0), span(30, 60, 1)];
        assert!(room_of(&reversed).is_empty());
    }

    #[test]
    fn the_owner_needs_one_and_a_half_times_the_next_voice() {
        let just_under = [span(0, 29, 0), span(29, 49, 1)];
        assert!(room_of(&just_under).is_empty());
        let exactly = [span(0, 30, 0), span(30, 50, 1)];
        assert_eq!(room_of(&exactly), vec![span(30, 50, ROOM_SPEAKER)]);
    }

    #[test]
    fn a_colleague_who_talks_far_more_than_the_owner_is_read_as_the_owner() {
        let spans = [span(0, 25, 0), span(25, 85, 1)];
        assert_eq!(room_of(&spans), vec![span(0, 25, ROOM_SPEAKER)]);
    }

    #[test]
    fn no_spans_and_one_voice_give_no_room() {
        assert!(room_of(&[]).is_empty());
        assert!(room_of(&[span(0, 60, 0)]).is_empty());
    }
}
