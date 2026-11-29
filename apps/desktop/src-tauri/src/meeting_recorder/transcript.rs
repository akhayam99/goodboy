use std::collections::HashMap;
use std::sync::Mutex;

use serde::Serialize;

use super::capture::Channel;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Segment {
    pub channel: Channel,
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
}

pub(crate) trait TranscriptStore: Send + Sync {
    fn append(&self, meeting_key: &str, segments: Vec<Segment>);

    fn segments(&self, meeting_key: &str) -> Vec<Segment>;

    fn count(&self, meeting_key: &str) -> usize;

    fn discard(&self, meeting_key: &str);
}

#[derive(Default)]
pub(crate) struct MemoryTranscript {
    meetings: Mutex<HashMap<String, Vec<Segment>>>,
}

impl MemoryTranscript {
    fn locked(&self) -> std::sync::MutexGuard<'_, HashMap<String, Vec<Segment>>> {
        self.meetings
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

impl TranscriptStore for MemoryTranscript {
    fn append(&self, meeting_key: &str, segments: Vec<Segment>) {
        let mut meetings = self.locked();
        let list = meetings.entry(meeting_key.to_string()).or_default();
        list.extend(segments);
        list.sort_by_key(|segment| (segment.start_ms, segment.end_ms));
    }

    fn segments(&self, meeting_key: &str) -> Vec<Segment> {
        self.locked().get(meeting_key).cloned().unwrap_or_default()
    }

    fn count(&self, meeting_key: &str) -> usize {
        self.locked().get(meeting_key).map_or(0, Vec::len)
    }

    fn discard(&self, meeting_key: &str) {
        self.locked().remove(meeting_key);
    }
}

#[cfg(test)]
mod tests {
    use super::{MemoryTranscript, Segment, TranscriptStore};
    use crate::meeting_recorder::capture::Channel;
    use crate::util::wire_shape::assert_wire_value;

    fn segment(channel: Channel, start_ms: u64, text: &str) -> Segment {
        Segment {
            channel,
            start_ms,
            end_ms: start_ms + 1_000,
            text: text.to_string(),
        }
    }

    #[test]
    fn segments_come_back_in_time_order_per_meeting() {
        let store = MemoryTranscript::default();
        store.append(
            "harborline",
            vec![segment(Channel::System, 5_000, "second")],
        );
        store.append("harborline", vec![segment(Channel::Mic, 1_000, "first")]);
        store.append("northwind", vec![segment(Channel::Mic, 0, "other")]);
        let texts: Vec<String> = store
            .segments("harborline")
            .into_iter()
            .map(|segment| segment.text)
            .collect();
        assert_eq!(texts, ["first", "second"]);
        assert_eq!(store.count("harborline"), 2);
        assert_eq!(store.count("northwind"), 1);
        assert_eq!(store.count("acme"), 0);
    }

    #[test]
    fn discarding_a_meeting_removes_only_its_text() {
        let store = MemoryTranscript::default();
        store.append("harborline", vec![segment(Channel::Mic, 1_000, "first")]);
        store.append("northwind", vec![segment(Channel::Mic, 0, "other")]);
        store.discard("harborline");
        assert_eq!(store.count("harborline"), 0);
        assert!(store.segments("harborline").is_empty());
        assert_eq!(store.count("northwind"), 1);
        store.discard("acme");
        assert_eq!(store.count("northwind"), 1);
    }

    #[test]
    fn a_segment_wire_shape_is_camel_case() {
        assert_wire_value(
            &segment(Channel::Mic, 2_000, "hello"),
            serde_json::json!({
                "channel": "mic",
                "startMs": 2000,
                "endMs": 3000,
                "text": "hello",
            }),
        );
    }
}
