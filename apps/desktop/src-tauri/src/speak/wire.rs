use std::io::{self, Read, Write};

use serde::{Deserialize, Serialize};

use crate::proc::helper_frames::{invalid, read_header, read_samples, write_frame};

pub(crate) const SAMPLE_RATE: u32 = 24_000;
const MAX_SAMPLES: usize = 24_000 * 2;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub(crate) enum Request {
    Load {
        id: u64,
        model_path: String,
        tokenizer_path: String,
        voice_path: String,
    },
    Say {
        id: u64,
        language: String,
        text: String,
    },
    Stop {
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
pub(crate) enum DoneReason {
    Finished,
    Stopped,
    CutShort,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub(crate) enum FailureReason {
    BadModel,
    NotLoaded,
    Speak,
    BadRequest,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub(crate) enum Response {
    Loaded {
        id: u64,
    },
    Audio {
        id: u64,
        sequence: u32,
        sample_count: u32,
    },
    Done {
        id: u64,
        pieces: u32,
        duration_ms: u64,
        reason: DoneReason,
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

#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Frame {
    pub response: Response,
    pub samples: Vec<f32>,
}

pub(crate) fn write_request(writer: &mut impl Write, request: &Request) -> io::Result<()> {
    let header = serde_json::to_vec(request).map_err(|error| invalid(&error.to_string()))?;
    write_frame(writer, &header, &[])
}

pub(crate) fn read_frame(reader: &mut impl Read) -> io::Result<Option<Frame>> {
    let Some(header) = read_header(reader)? else {
        return Ok(None);
    };
    let response: Response =
        serde_json::from_slice(&header).map_err(|error| invalid(&error.to_string()))?;
    let samples = match &response {
        Response::Audio { sample_count, .. } => {
            read_samples(reader, *sample_count as usize, MAX_SAMPLES)?
        }
        _ => Vec::new(),
    };
    Ok(Some(Frame { response, samples }))
}

#[cfg(test)]
mod tests {
    use super::*;

    const FIXTURE: &str = include_str!("../../helpers/speak/tests/fixtures/wire.json");

    fn fixture() -> serde_json::Value {
        serde_json::from_str(FIXTURE).expect("the shared wire fixture parses")
    }

    #[test]
    fn every_request_in_the_shared_fixture_round_trips() {
        let fixture = fixture();
        let requests = fixture["requests"].as_array().expect("requests");
        assert_eq!(requests.len(), 5);
        for value in requests {
            let parsed: Request = serde_json::from_value(value.clone()).expect("parses");
            assert_eq!(&serde_json::to_value(&parsed).expect("json"), value);
        }
    }

    #[test]
    fn every_response_in_the_shared_fixture_round_trips() {
        let fixture = fixture();
        let responses = fixture["responses"].as_array().expect("responses");
        assert_eq!(responses.len(), 7);
        for value in responses {
            let parsed: Response = serde_json::from_value(value.clone()).expect("parses");
            assert_eq!(&serde_json::to_value(&parsed).expect("json"), value);
        }
    }

    fn framed(response: &Response, samples: &[f32]) -> Vec<u8> {
        let header = serde_json::to_vec(response).expect("json");
        let mut bytes = Vec::new();
        write_frame(&mut bytes, &header, samples).expect("write");
        bytes
    }

    #[test]
    fn an_audio_frame_carries_its_samples_and_the_next_frame_follows() {
        let audio = Response::Audio {
            id: 2,
            sequence: 0,
            sample_count: 3,
        };
        let done = Response::Done {
            id: 2,
            pieces: 1,
            duration_ms: 80,
            reason: DoneReason::Finished,
        };
        let mut bytes = framed(&audio, &[0.25, -0.5, 1.0]);
        bytes.extend(framed(&done, &[]));
        let mut reader = bytes.as_slice();
        let first = read_frame(&mut reader).expect("read").expect("a frame");
        assert_eq!(first.response, audio);
        assert_eq!(first.samples, vec![0.25, -0.5, 1.0]);
        let second = read_frame(&mut reader).expect("read").expect("a frame");
        assert_eq!(second.response, done);
        assert!(second.samples.is_empty());
        assert_eq!(read_frame(&mut reader).expect("end"), None);
    }

    #[test]
    fn an_audio_frame_over_two_seconds_is_refused() {
        let audio = Response::Audio {
            id: 2,
            sequence: 0,
            sample_count: MAX_SAMPLES as u32 + 1,
        };
        let bytes = framed(&audio, &[]);
        assert!(read_frame(&mut bytes.as_slice()).is_err());
    }

    #[test]
    fn a_say_goes_out_as_a_header_with_no_payload() {
        let request = Request::Say {
            id: 4,
            language: "it".to_string(),
            text: "Il deploy di notify-relay \u{e8} fallito.".to_string(),
        };
        let mut bytes = Vec::new();
        write_request(&mut bytes, &request).expect("write");
        let header = read_header(&mut bytes.as_slice())
            .expect("read")
            .expect("a header");
        assert_eq!(bytes.len(), 4 + header.len());
        let read: Request = serde_json::from_slice(&header).expect("parses");
        assert_eq!(read, request);
    }
}
