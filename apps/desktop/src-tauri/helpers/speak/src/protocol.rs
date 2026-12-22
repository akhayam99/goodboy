use std::io::{self, Read, Write};

use serde::{Deserialize, Serialize};

pub const MAX_HEADER_BYTES: usize = 64 * 1024;
pub const MAX_SAMPLES: usize = 24_000 * 2;
pub const SAMPLE_RATE: u32 = 24_000;
pub const PIECE_SAMPLES: u32 = 1_920;
const SAMPLE_BYTES: usize = 4;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Request {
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
    Ping {
        id: u64,
    },
    Shutdown {
        id: u64,
    },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DoneReason {
    Finished,
    Stopped,
    CutShort,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FailureReason {
    BadModel,
    NotLoaded,
    Speak,
    BadRequest,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Response {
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

pub fn read_request(reader: &mut impl Read) -> io::Result<Option<Request>> {
    let Some(header) = read_header(reader)? else {
        return Ok(None);
    };
    serde_json::from_slice(&header)
        .map(Some)
        .map_err(|error| invalid(&error.to_string()))
}

pub fn write_request(writer: &mut impl Write, request: &Request) -> io::Result<()> {
    let header = serde_json::to_vec(request).map_err(|error| invalid(&error.to_string()))?;
    write_header(writer, &header)?;
    writer.flush()
}

pub fn read_response(reader: &mut impl Read) -> io::Result<Option<(Response, Vec<f32>)>> {
    let Some(header) = read_header(reader)? else {
        return Ok(None);
    };
    let response: Response =
        serde_json::from_slice(&header).map_err(|error| invalid(&error.to_string()))?;
    let samples = match &response {
        Response::Audio { sample_count, .. } => read_samples(reader, *sample_count as usize)?,
        _ => Vec::new(),
    };
    Ok(Some((response, samples)))
}

pub fn write_response(
    writer: &mut impl Write,
    response: &Response,
    samples: &[f32],
) -> io::Result<()> {
    let header = serde_json::to_vec(response).map_err(|error| invalid(&error.to_string()))?;
    let mut bytes = Vec::with_capacity(4 + header.len() + samples.len() * SAMPLE_BYTES);
    write_header(&mut bytes, &header)?;
    for sample in samples {
        bytes.extend_from_slice(&sample.to_le_bytes());
    }
    writer.write_all(&bytes)?;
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
    fn an_audio_response_carries_its_samples_after_the_header() {
        let response = Response::Audio {
            id: 7,
            sequence: 2,
            sample_count: 3,
        };
        let mut bytes = Vec::new();
        write_response(&mut bytes, &response, &[0.25, -0.5, 1.0]).expect("write");
        let (read, samples) = read_response(&mut bytes.as_slice())
            .expect("read")
            .expect("a frame");
        assert_eq!(read, response);
        assert_eq!(samples, vec![0.25, -0.5, 1.0]);
    }

    #[test]
    fn a_say_request_round_trips() {
        let request = Request::Say {
            id: 4,
            language: "it".to_string(),
            text: "Il deploy di notify-relay \u{e8} fallito.".to_string(),
        };
        let mut bytes = Vec::new();
        write_request(&mut bytes, &request).expect("write");
        assert_eq!(
            read_request(&mut bytes.as_slice()).expect("read"),
            Some(request)
        );
    }

    #[test]
    fn a_clean_end_of_input_is_not_an_error() {
        assert!(read_request(&mut [].as_slice()).expect("eof").is_none());
        assert!(read_response(&mut [].as_slice()).expect("eof").is_none());
    }

    #[test]
    fn a_truncated_payload_is_an_error() {
        let response = Response::Audio {
            id: 1,
            sequence: 0,
            sample_count: 4,
        };
        let mut bytes = Vec::new();
        write_response(&mut bytes, &response, &[0.0, 0.0]).expect("write");
        assert!(read_response(&mut bytes.as_slice()).is_err());
    }

    #[test]
    fn an_oversized_header_is_refused() {
        let mut bytes = (MAX_HEADER_BYTES as u32 + 1).to_le_bytes().to_vec();
        bytes.extend_from_slice(&[0; 8]);
        assert!(read_request(&mut bytes.as_slice()).is_err());
    }

    #[test]
    fn an_oversized_payload_is_refused() {
        let header = serde_json::to_vec(&Response::Audio {
            id: 1,
            sequence: 0,
            sample_count: (MAX_SAMPLES + 1) as u32,
        })
        .expect("json");
        let mut bytes = (header.len() as u32).to_le_bytes().to_vec();
        bytes.extend_from_slice(&header);
        assert!(read_response(&mut bytes.as_slice()).is_err());
    }

    #[test]
    fn an_unknown_kind_is_refused() {
        let header = br#"{"kind":"sing","id":1}"#;
        let mut bytes = (header.len() as u32).to_le_bytes().to_vec();
        bytes.extend_from_slice(header);
        assert!(read_request(&mut bytes.as_slice()).is_err());
    }

    #[test]
    fn the_wire_fixture_matches_every_request() {
        let fixture = fixture();
        let requests = fixture["requests"].as_array().expect("requests");
        assert_eq!(requests.len(), 5);
        for value in requests {
            let parsed: Request = serde_json::from_value(value.clone()).expect("parses");
            assert_eq!(&serde_json::to_value(&parsed).expect("json"), value);
        }
    }

    #[test]
    fn the_wire_fixture_matches_every_response() {
        let fixture = fixture();
        let responses = fixture["responses"].as_array().expect("responses");
        assert_eq!(responses.len(), 7);
        for value in responses {
            let parsed: Response = serde_json::from_value(value.clone()).expect("parses");
            assert_eq!(&serde_json::to_value(&parsed).expect("json"), value);
        }
    }
}
