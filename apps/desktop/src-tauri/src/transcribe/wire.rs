use std::io::{self, Read, Write};

use serde::{Deserialize, Serialize};

const MAX_HEADER_BYTES: usize = 64 * 1024;
const SAMPLE_BYTES: usize = 4;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub(crate) enum WireChannel {
    Mic,
    System,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub(crate) enum Request {
    Load {
        id: u64,
        model_path: String,
    },
    Transcribe {
        id: u64,
        channel: WireChannel,
        start_ms: u64,
        language: String,
        sample_count: u32,
    },
    Command {
        id: u64,
        language: String,
        sample_count: u32,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        vocabulary: Vec<String>,
        #[serde(default, skip_serializing_if = "std::collections::BTreeMap::is_empty")]
        words: std::collections::BTreeMap<String, Vec<String>>,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        offered: Vec<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        settled: Option<String>,
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        is_partial: bool,
    },
    LoadSpeaker {
        id: u64,
        model_path: String,
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        can_hear_room: bool,
    },
    Turns {
        id: u64,
    },
    #[cfg_attr(not(test), allow(dead_code))]
    Ping {
        id: u64,
    },
    #[cfg_attr(not(test), allow(dead_code))]
    Shutdown {
        id: u64,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub(crate) enum FailureReason {
    BadModel,
    NotLoaded,
    Unsupported,
    Decode,
    BadRequest,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct WireUtterance {
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct WireTurn {
    pub start_ms: u64,
    pub end_ms: u64,
    pub speaker: u8,
}

#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub(crate) struct WireHeard {
    pub turns: Vec<WireTurn>,
    pub room: Vec<WireTurn>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub(crate) enum Response {
    Loaded {
        id: u64,
        model: String,
    },
    SpeakerLoaded {
        id: u64,
        model: String,
    },
    Turns {
        id: u64,
        turns: Vec<WireTurn>,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        room: Vec<WireTurn>,
    },
    Utterances {
        id: u64,
        language: Option<String>,
        utterances: Vec<WireUtterance>,
    },
    CommandText {
        id: u64,
        text: String,
        language: Option<String>,
        language_probability: f32,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        settled: Option<String>,
    },
    Pong {
        id: u64,
    },
    Failed {
        id: u64,
        reason: FailureReason,
        message: String,
    },
}

impl Request {
    pub(crate) fn id(&self) -> u64 {
        match self {
            Request::Load { id, .. }
            | Request::LoadSpeaker { id, .. }
            | Request::Turns { id }
            | Request::Transcribe { id, .. }
            | Request::Command { id, .. }
            | Request::Ping { id }
            | Request::Shutdown { id } => *id,
        }
    }
}

impl Response {
    pub(crate) fn id(&self) -> u64 {
        match self {
            Response::Loaded { id, .. }
            | Response::SpeakerLoaded { id, .. }
            | Response::Turns { id, .. }
            | Response::Utterances { id, .. }
            | Response::CommandText { id, .. }
            | Response::Pong { id }
            | Response::Failed { id, .. } => *id,
        }
    }
}

fn invalid(message: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, message.to_string())
}

pub(crate) fn write_request(
    writer: &mut impl Write,
    request: &Request,
    samples: &[f32],
) -> io::Result<()> {
    let header = serde_json::to_vec(request).map_err(|error| invalid(&error.to_string()))?;
    if header.len() > MAX_HEADER_BYTES {
        return Err(invalid("the frame header is too large"));
    }
    let mut frame = Vec::with_capacity(4 + header.len() + samples.len() * SAMPLE_BYTES);
    frame.extend_from_slice(&(header.len() as u32).to_le_bytes());
    frame.extend_from_slice(&header);
    for sample in samples {
        frame.extend_from_slice(&sample.to_le_bytes());
    }
    writer.write_all(&frame)?;
    writer.flush()
}

pub(crate) fn read_response(reader: &mut impl Read) -> io::Result<Option<Response>> {
    let mut length = [0_u8; 4];
    match reader.read_exact(&mut length) {
        Ok(()) => {}
        Err(error) if error.kind() == io::ErrorKind::UnexpectedEof => return Ok(None),
        Err(error) => return Err(error),
    }
    let length = u32::from_le_bytes(length) as usize;
    if length == 0 || length > MAX_HEADER_BYTES {
        return Err(invalid("the frame header has an unreasonable size"));
    }
    let mut header = vec![0_u8; length];
    reader.read_exact(&mut header)?;
    serde_json::from_slice(&header)
        .map(Some)
        .map_err(|error| invalid(&error.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    const FIXTURE: &str = include_str!("../../helpers/transcribe/tests/fixtures/wire.json");

    fn fixture() -> serde_json::Value {
        serde_json::from_str(FIXTURE).expect("the shared wire fixture parses")
    }

    #[test]
    fn every_request_in_the_shared_fixture_round_trips() {
        let fixture = fixture();
        let requests = fixture["requests"].as_array().expect("requests");
        assert!(!requests.is_empty());
        for value in requests {
            let parsed: Request = serde_json::from_value(value.clone()).expect("parses");
            assert_eq!(&serde_json::to_value(&parsed).expect("json"), value);
        }
    }

    #[test]
    fn every_response_in_the_shared_fixture_round_trips() {
        let fixture = fixture();
        let responses = fixture["responses"].as_array().expect("responses");
        assert!(!responses.is_empty());
        for value in responses {
            let parsed: Response = serde_json::from_value(value.clone()).expect("parses");
            assert_eq!(&serde_json::to_value(&parsed).expect("json"), value);
        }
    }

    #[test]
    fn a_request_is_a_length_prefixed_header_then_little_endian_samples() {
        let request = Request::Transcribe {
            id: 2,
            channel: WireChannel::Mic,
            start_ms: 0,
            language: "en".to_string(),
            sample_count: 2,
        };
        let mut bytes = Vec::new();
        write_request(&mut bytes, &request, &[1.0, -1.0]).expect("write");
        let header_length = u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as usize;
        let payload = &bytes[4 + header_length..];
        assert_eq!(payload.len(), 8);
        assert_eq!(&payload[..4], &1.0_f32.to_le_bytes());
        assert_eq!(&payload[4..], &(-1.0_f32).to_le_bytes());
    }

    #[test]
    fn a_response_frame_is_read_back_and_a_clean_end_is_none() {
        let response = Response::Pong { id: 9 };
        let header = serde_json::to_vec(&response).expect("json");
        let mut bytes = (header.len() as u32).to_le_bytes().to_vec();
        bytes.extend_from_slice(&header);
        let mut reader = bytes.as_slice();
        assert_eq!(read_response(&mut reader).expect("read"), Some(response));
        assert_eq!(read_response(&mut reader).expect("end"), None);
    }

    #[test]
    fn an_oversized_response_header_is_refused() {
        let mut bytes = (MAX_HEADER_BYTES as u32 + 1).to_le_bytes().to_vec();
        bytes.extend_from_slice(&[0; 8]);
        assert!(read_response(&mut bytes.as_slice()).is_err());
    }

    #[test]
    fn a_response_exposes_its_id() {
        assert_eq!(Response::Pong { id: 4 }.id(), 4);
        assert_eq!(
            Response::Failed {
                id: 8,
                reason: FailureReason::Decode,
                message: "x".to_string()
            }
            .id(),
            8
        );
    }
}
