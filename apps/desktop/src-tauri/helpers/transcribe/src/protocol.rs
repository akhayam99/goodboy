use std::collections::BTreeMap;
use std::io::{self, Read, Write};

use serde::{Deserialize, Serialize};

pub const MAX_HEADER_BYTES: usize = 64 * 1024;
pub const MAX_SAMPLES: usize = 16_000 * 120;
const SAMPLE_BYTES: usize = 4;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Channel {
    Mic,
    System,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Request {
    Load {
        id: u64,
        model_path: String,
    },
    Transcribe {
        id: u64,
        channel: Channel,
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
        #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
        words: BTreeMap<String, Vec<String>>,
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
    Ping {
        id: u64,
    },
    Shutdown {
        id: u64,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FailureReason {
    BadModel,
    NotLoaded,
    Unsupported,
    Decode,
    BadRequest,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Utterance {
    pub start_ms: u64,
    pub end_ms: u64,
    pub text: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct SpeakerTurn {
    pub start_ms: u64,
    pub end_ms: u64,
    pub speaker: u8,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Response {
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
        turns: Vec<SpeakerTurn>,
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        room: Vec<SpeakerTurn>,
    },
    Utterances {
        id: u64,
        language: Option<String>,
        utterances: Vec<Utterance>,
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

fn invalid(message: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, message.to_string())
}

fn read_header(reader: &mut impl Read) -> io::Result<Option<Vec<u8>>> {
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
    Ok(Some(header))
}

fn write_header(writer: &mut impl Write, header: &[u8]) -> io::Result<()> {
    if header.len() > MAX_HEADER_BYTES {
        return Err(invalid("the frame header is too large"));
    }
    writer.write_all(&(header.len() as u32).to_le_bytes())?;
    writer.write_all(header)
}

fn read_samples(reader: &mut impl Read, count: usize) -> io::Result<Vec<f32>> {
    if count > MAX_SAMPLES {
        return Err(invalid("the audio payload is too large"));
    }
    let mut bytes = vec![0_u8; count * SAMPLE_BYTES];
    reader.read_exact(&mut bytes)?;
    Ok(bytes
        .as_chunks::<SAMPLE_BYTES>()
        .0
        .iter()
        .map(|chunk| f32::from_le_bytes(*chunk))
        .collect())
}

fn write_samples(writer: &mut impl Write, samples: &[f32]) -> io::Result<()> {
    let mut bytes = Vec::with_capacity(samples.len() * SAMPLE_BYTES);
    for sample in samples {
        bytes.extend_from_slice(&sample.to_le_bytes());
    }
    writer.write_all(&bytes)
}

pub fn read_request(reader: &mut impl Read) -> io::Result<Option<(Request, Vec<f32>)>> {
    let Some(header) = read_header(reader)? else {
        return Ok(None);
    };
    let request: Request =
        serde_json::from_slice(&header).map_err(|error| invalid(&error.to_string()))?;
    let samples = match &request {
        Request::Transcribe { sample_count, .. } | Request::Command { sample_count, .. } => {
            read_samples(reader, *sample_count as usize)?
        }
        _ => Vec::new(),
    };
    Ok(Some((request, samples)))
}

pub fn write_request(
    writer: &mut impl Write,
    request: &Request,
    samples: &[f32],
) -> io::Result<()> {
    let header = serde_json::to_vec(request).map_err(|error| invalid(&error.to_string()))?;
    write_header(writer, &header)?;
    write_samples(writer, samples)?;
    writer.flush()
}

pub fn read_response(reader: &mut impl Read) -> io::Result<Option<Response>> {
    let Some(header) = read_header(reader)? else {
        return Ok(None);
    };
    serde_json::from_slice(&header)
        .map(Some)
        .map_err(|error| invalid(&error.to_string()))
}

pub fn write_response(writer: &mut impl Write, response: &Response) -> io::Result<()> {
    let header = serde_json::to_vec(response).map_err(|error| invalid(&error.to_string()))?;
    write_header(writer, &header)?;
    writer.flush()
}

#[cfg(test)]
mod tests {
    use super::*;

    const FIXTURE: &str = include_str!("../tests/fixtures/wire.json");

    fn fixture() -> serde_json::Value {
        serde_json::from_str(FIXTURE).expect("the wire fixture parses")
    }

    #[test]
    fn a_transcribe_request_carries_its_samples_after_the_header() {
        let request = Request::Transcribe {
            id: 7,
            channel: Channel::System,
            start_ms: 30_000,
            language: "it".to_string(),
            sample_count: 3,
        };
        let mut bytes = Vec::new();
        write_request(&mut bytes, &request, &[0.25, -0.5, 1.0]).expect("write");
        let (read, samples) = read_request(&mut bytes.as_slice())
            .expect("read")
            .expect("a frame");
        assert_eq!(read, request);
        assert_eq!(samples, vec![0.25, -0.5, 1.0]);
    }

    #[test]
    fn a_command_request_carries_vocabulary_and_samples() {
        let request = Request::Command {
            id: 11,
            language: "auto".to_string(),
            sample_count: 2,
            vocabulary: vec!["ledger-core".to_string(), "notify-relay".to_string()],
            words: BTreeMap::from([("it".to_string(), vec!["apri".to_string()])]),
            offered: vec!["it".to_string(), "en".to_string()],
            settled: Some("it".to_string()),
            is_partial: true,
        };
        let mut bytes = Vec::new();
        write_request(&mut bytes, &request, &[0.5, -0.5]).expect("write");
        let (read, samples) = read_request(&mut bytes.as_slice())
            .expect("read")
            .expect("a frame");
        assert_eq!(read, request);
        assert_eq!(samples, vec![0.5, -0.5]);
    }

    #[test]
    fn a_command_request_without_vocabulary_or_partial_flag_parses() {
        let header = br#"{"kind":"command","id":1,"language":"it","sample_count":0}"#;
        let mut bytes = (header.len() as u32).to_le_bytes().to_vec();
        bytes.extend_from_slice(header);
        let (request, _) = read_request(&mut bytes.as_slice())
            .expect("read")
            .expect("a frame");
        assert_eq!(
            request,
            Request::Command {
                id: 1,
                language: "it".to_string(),
                sample_count: 0,
                vocabulary: Vec::new(),
                words: BTreeMap::new(),
                offered: Vec::new(),
                settled: None,
                is_partial: false
            }
        );
    }

    #[test]
    fn a_command_text_response_round_trips() {
        let response = Response::CommandText {
            id: 4,
            text: "apri il calendario".to_string(),
            language: Some("it".to_string()),
            language_probability: 0.93,
            settled: Some("it".to_string()),
        };
        let mut bytes = Vec::new();
        write_response(&mut bytes, &response).expect("write");
        assert_eq!(
            read_response(&mut bytes.as_slice()).expect("read"),
            Some(response)
        );
    }

    #[test]
    fn a_clean_end_of_input_is_not_an_error() {
        assert!(read_request(&mut [].as_slice()).expect("eof").is_none());
        assert!(read_response(&mut [].as_slice()).expect("eof").is_none());
    }

    #[test]
    fn a_truncated_payload_is_an_error() {
        let request = Request::Transcribe {
            id: 1,
            channel: Channel::Mic,
            start_ms: 0,
            language: "en".to_string(),
            sample_count: 4,
        };
        let mut bytes = Vec::new();
        write_request(&mut bytes, &request, &[0.0, 0.0]).expect("write");
        assert!(read_request(&mut bytes.as_slice()).is_err());
    }

    #[test]
    fn an_oversized_header_is_refused() {
        let mut bytes = (MAX_HEADER_BYTES as u32 + 1).to_le_bytes().to_vec();
        bytes.extend_from_slice(&[0; 8]);
        assert!(read_request(&mut bytes.as_slice()).is_err());
    }

    #[test]
    fn an_oversized_payload_is_refused() {
        let header = serde_json::to_vec(&Request::Transcribe {
            id: 1,
            channel: Channel::Mic,
            start_ms: 0,
            language: "en".to_string(),
            sample_count: (MAX_SAMPLES + 1) as u32,
        })
        .expect("json");
        let mut bytes = (header.len() as u32).to_le_bytes().to_vec();
        bytes.extend_from_slice(&header);
        assert!(read_request(&mut bytes.as_slice()).is_err());
    }

    #[test]
    fn the_wire_fixture_matches_every_request() {
        let fixture = fixture();
        let requests = fixture["requests"].as_array().expect("requests");
        assert!(!requests.is_empty());
        for value in requests {
            let parsed: Request = serde_json::from_value(value.clone()).expect("parses");
            assert_eq!(&serde_json::to_value(&parsed).expect("json"), value);
        }
    }

    #[test]
    fn the_wire_fixture_matches_every_response() {
        let fixture = fixture();
        let responses = fixture["responses"].as_array().expect("responses");
        assert!(!responses.is_empty());
        for value in responses {
            let parsed: Response = serde_json::from_value(value.clone()).expect("parses");
            assert_eq!(&serde_json::to_value(&parsed).expect("json"), value);
        }
    }
}
