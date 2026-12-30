use serde::{Deserialize, Serialize};

pub const PROTOCOL: u32 = 1;
pub const MAX_BYTES: usize = 64 * 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Verb {
    State,
    Alive,
    Accounts,
    Boxes,
    Fetch,
    Newest,
    Mails,
    Open,
    Draft,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub protocol: u32,
    pub verb: Verb,
    pub args: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase", tag = "kind", content = "value")]
pub enum Answer {
    Status(i32),
    Text(String),
    Fault(i32),
    Refused,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Reply {
    pub protocol: u32,
    pub answer: Answer,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Hello {
    pub protocol: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BadMessage {
    TooLong,
    NotOurs,
    OtherProtocol(u32),
}

#[derive(Deserialize)]
struct Numbered {
    protocol: u32,
}

pub fn encode<T: Serialize>(message: &T) -> Result<Vec<u8>, BadMessage> {
    let bytes = serde_json::to_vec(message).map_err(|_| BadMessage::NotOurs)?;
    if bytes.len() > MAX_BYTES {
        return Err(BadMessage::TooLong);
    }
    Ok(bytes)
}

pub fn decode<T: for<'de> Deserialize<'de>>(bytes: &[u8]) -> Result<T, BadMessage> {
    if bytes.len() > MAX_BYTES {
        return Err(BadMessage::TooLong);
    }
    let numbered: Numbered = serde_json::from_slice(bytes).map_err(|_| BadMessage::NotOurs)?;
    if numbered.protocol != PROTOCOL {
        return Err(BadMessage::OtherProtocol(numbered.protocol));
    }
    serde_json::from_slice(bytes).map_err(|_| BadMessage::NotOurs)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_request_comes_back_as_it_was_sent() {
        let request = Request {
            protocol: PROTOCOL,
            verb: Verb::Newest,
            args: vec!["a\u{1e}\"\\\n".to_string(), "è".to_string()],
        };
        let bytes = encode(&request).unwrap();
        assert_eq!(decode::<Request>(&bytes), Ok(request));
    }

    #[test]
    fn another_protocol_is_named_and_never_read() {
        let old = br#"{"protocol":0,"verb":"send","args":[]}"#;
        assert_eq!(decode::<Request>(old), Err(BadMessage::OtherProtocol(0)));
        let next = br#"{"protocol":2,"verb":"accounts","args":[],"more":1}"#;
        assert_eq!(decode::<Request>(next), Err(BadMessage::OtherProtocol(2)));
    }

    #[test]
    fn a_verb_or_a_field_we_do_not_know_is_refused() {
        for bytes in [
            &br#"{"protocol":1,"verb":"send","args":[]}"#[..],
            br#"{"protocol":1,"verb":"accounts","args":[],"script":"tell"}"#,
            br#"{"protocol":1,"args":[]}"#,
            b"tell application",
            b"",
        ] {
            assert_eq!(decode::<Request>(bytes), Err(BadMessage::NotOurs));
        }
    }
}
