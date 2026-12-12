use std::sync::Mutex;

use super::echo_text::dedupe;
use super::{CaptureState, Segment, StoreError, TranscriptStore, Written};

#[derive(Debug, Clone)]
struct Capture {
    id: String,
    meeting_key: String,
    started_at_ms: i64,
    state: CaptureState,
    language: String,
    segments: Vec<Segment>,
}

#[derive(Default)]
pub(crate) struct MemoryTranscript {
    captures: Mutex<Vec<Capture>>,
}

impl MemoryTranscript {
    fn locked(&self) -> std::sync::MutexGuard<'_, Vec<Capture>> {
        self.captures
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub(crate) fn capture_ids(&self, meeting_key: &str) -> Vec<String> {
        self.locked()
            .iter()
            .filter(|capture| capture.meeting_key == meeting_key)
            .map(|capture| capture.id.clone())
            .collect()
    }

    pub(crate) fn languages(&self, meeting_key: &str) -> Vec<String> {
        self.locked()
            .iter()
            .filter(|capture| capture.meeting_key == meeting_key)
            .map(|capture| capture.language.clone())
            .collect()
    }

    pub(crate) fn states(&self, meeting_key: &str) -> Vec<CaptureState> {
        self.locked()
            .iter()
            .filter(|capture| capture.meeting_key == meeting_key)
            .map(|capture| capture.state)
            .collect()
    }
}

impl TranscriptStore for MemoryTranscript {
    fn open(&self, meeting_key: &str, at_ms: i64) -> Result<String, StoreError> {
        let mut captures = self.locked();
        let id = format!("capture-{}", captures.len());
        captures.push(Capture {
            id: id.clone(),
            meeting_key: meeting_key.to_string(),
            started_at_ms: at_ms,
            state: CaptureState::Recording,
            language: String::new(),
            segments: Vec::new(),
        });
        Ok(id)
    }

    fn mark(
        &self,
        capture_id: &str,
        state: CaptureState,
        _at_ms: i64,
    ) -> Result<Written, StoreError> {
        let mut captures = self.locked();
        let Some(capture) = captures.iter_mut().find(|capture| capture.id == capture_id) else {
            return Ok(Written::Dropped);
        };
        capture.state = state;
        Ok(Written::Done)
    }

    fn set_language(
        &self,
        capture_id: &str,
        language: &str,
        _at_ms: i64,
    ) -> Result<Written, StoreError> {
        let mut captures = self.locked();
        let Some(capture) = captures.iter_mut().find(|capture| capture.id == capture_id) else {
            return Ok(Written::Dropped);
        };
        capture.language = language.to_string();
        Ok(Written::Done)
    }

    fn append(&self, capture_id: &str, segments: Vec<Segment>) -> Result<Written, StoreError> {
        let mut captures = self.locked();
        let Some(capture) = captures.iter_mut().find(|capture| capture.id == capture_id) else {
            return Ok(Written::Dropped);
        };
        let mut batch = segments;
        batch.sort_by_key(Segment::time_key);
        let plan = dedupe(&capture.segments, batch);
        let mut index = 0;
        capture.segments.retain(|_| {
            index += 1;
            !plan.removed.contains(&(index - 1))
        });
        capture.segments.extend(plan.kept);
        Ok(Written::Done)
    }

    fn abandon(&self, capture_id: &str) -> Result<(), StoreError> {
        self.locked()
            .retain(|capture| capture.id != capture_id || !capture.segments.is_empty());
        Ok(())
    }

    fn segments(&self, meeting_key: &str) -> Result<Vec<Segment>, StoreError> {
        Ok(self
            .locked()
            .iter()
            .filter(|capture| capture.meeting_key == meeting_key)
            .flat_map(|capture| {
                let mut lines = capture.segments.clone();
                lines.sort_by_key(Segment::time_key);
                lines
            })
            .collect())
    }

    fn count(&self, meeting_key: &str) -> Result<usize, StoreError> {
        Ok(self
            .locked()
            .iter()
            .filter(|capture| capture.meeting_key == meeting_key)
            .map(|capture| capture.segments.len())
            .sum())
    }

    fn first_started_at(&self, meeting_key: &str) -> Result<Option<i64>, StoreError> {
        Ok(self
            .locked()
            .iter()
            .filter(|capture| capture.meeting_key == meeting_key)
            .map(|capture| capture.started_at_ms)
            .min())
    }
}

#[cfg(test)]
mod tests {
    use super::{CaptureState, MemoryTranscript, Segment, TranscriptStore, Written};
    use crate::meeting_recorder::capture::Channel;

    fn segment(channel: Channel, start_ms: u64, text: &str) -> Segment {
        Segment {
            channel,
            start_ms,
            end_ms: start_ms + 1_000,
            text: text.to_string(),
        }
    }

    #[test]
    fn a_batch_comes_back_in_time_order_and_meetings_stay_apart() {
        let store = MemoryTranscript::default();
        let harborline = store.open("harborline", 0).expect("opens");
        let northwind = store.open("northwind", 0).expect("opens");
        store
            .append(
                &harborline,
                vec![
                    segment(Channel::System, 5_000, "second"),
                    segment(Channel::Mic, 1_000, "first"),
                ],
            )
            .expect("appends");
        store
            .append(&northwind, vec![segment(Channel::Mic, 0, "other")])
            .expect("appends");
        let texts: Vec<String> = store
            .segments("harborline")
            .expect("reads")
            .into_iter()
            .map(|segment| segment.text)
            .collect();
        assert_eq!(texts, ["first", "second"]);
        assert_eq!(store.count("harborline"), Ok(2));
        assert_eq!(store.count("northwind"), Ok(1));
        assert_eq!(store.count("acme"), Ok(0));
    }

    #[test]
    fn two_channel_batches_out_of_time_order_read_back_in_time_order() {
        let store = MemoryTranscript::default();
        let harborline = store.open("harborline", 0).expect("opens");
        store
            .append(
                &harborline,
                vec![
                    segment(Channel::Mic, 0, "mic 0"),
                    segment(Channel::Mic, 15_000, "mic 15"),
                    segment(Channel::Mic, 27_000, "mic 27"),
                ],
            )
            .expect("appends");
        store
            .append(
                &harborline,
                vec![
                    segment(Channel::System, 6_000, "call 6"),
                    segment(Channel::System, 15_000, "call 15"),
                ],
            )
            .expect("appends");
        let texts: Vec<String> = store
            .segments("harborline")
            .expect("reads")
            .into_iter()
            .map(|segment| segment.text)
            .collect();
        assert_eq!(texts, ["mic 0", "call 6", "mic 15", "call 15", "mic 27"]);
    }

    #[test]
    fn a_resumed_capture_reads_after_the_first_one_whatever_its_times() {
        let store = MemoryTranscript::default();
        let first = store.open("harborline", 0).expect("opens");
        store
            .append(
                &first,
                vec![
                    segment(Channel::System, 50_000, "first call late"),
                    segment(Channel::Mic, 40_000, "first mic late"),
                ],
            )
            .expect("appends");
        let retry = store.open("harborline", 100_000).expect("opens");
        store
            .append(
                &retry,
                vec![
                    segment(Channel::Mic, 0, "retry mic early"),
                    segment(Channel::System, 5_000, "retry call early"),
                ],
            )
            .expect("appends");
        let texts: Vec<String> = store
            .segments("harborline")
            .expect("reads")
            .into_iter()
            .map(|segment| segment.text)
            .collect();
        assert_eq!(
            texts,
            [
                "first mic late",
                "first call late",
                "retry mic early",
                "retry call early"
            ]
        );
    }

    #[test]
    fn an_unknown_capture_drops_the_write() {
        let store = MemoryTranscript::default();
        assert_eq!(
            store.append("capture-missing", vec![segment(Channel::Mic, 0, "lost")]),
            Ok(Written::Dropped)
        );
        assert_eq!(
            store.mark("capture-missing", CaptureState::Stopped, 0),
            Ok(Written::Dropped)
        );
    }

    #[test]
    fn a_late_call_line_removes_the_held_mic_echo_and_the_other_lines_stay_in_order() {
        let store = MemoryTranscript::default();
        let harborline = store.open("harborline", 0).expect("opens");
        let echo = "let us book the Harborline review for Monday";
        store
            .append(
                &harborline,
                vec![
                    segment(Channel::Mic, 1_000, "my own question about Cascadia"),
                    segment(Channel::Mic, 10_100, echo),
                    segment(Channel::Mic, 40_000, "one more thing for Northwind"),
                ],
            )
            .expect("appends");
        store
            .append(&harborline, vec![segment(Channel::System, 10_000, echo)])
            .expect("appends");
        let lines: Vec<(Channel, String)> = store
            .segments("harborline")
            .expect("reads")
            .into_iter()
            .map(|segment| (segment.channel, segment.text))
            .collect();
        assert_eq!(
            lines,
            [
                (Channel::Mic, "my own question about Cascadia".to_string()),
                (Channel::System, echo.to_string()),
                (Channel::Mic, "one more thing for Northwind".to_string()),
            ]
        );
    }

    #[test]
    fn a_mic_line_that_repeats_the_call_is_not_stored_when_the_call_came_first() {
        let store = MemoryTranscript::default();
        let harborline = store.open("harborline", 0).expect("opens");
        let echo = "let us book the Harborline review for Monday";
        store
            .append(&harborline, vec![segment(Channel::System, 10_000, echo)])
            .expect("appends");
        store
            .append(&harborline, vec![segment(Channel::Mic, 10_100, echo)])
            .expect("appends");
        assert_eq!(store.count("harborline"), Ok(1));
    }

    #[test]
    fn an_empty_capture_is_abandoned_and_a_used_one_stays() {
        let store = MemoryTranscript::default();
        let empty = store.open("harborline", 0).expect("opens");
        let used = store.open("harborline", 0).expect("opens");
        store
            .append(&used, vec![segment(Channel::Mic, 0, "kept")])
            .expect("appends");
        store.abandon(&empty).expect("abandons");
        store.abandon(&used).expect("abandons");
        assert_eq!(store.capture_ids("harborline"), [used]);
    }
}
