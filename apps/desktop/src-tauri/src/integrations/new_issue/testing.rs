use std::sync::{Arc, Mutex};

use serde_json::Value;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};

use super::IssueDraft;

pub(crate) fn draft_from(source: &str) -> IssueDraft {
    IssueDraft {
        container: "ledger-core".to_string(),
        type_id: None,
        title: "Refund limit per customer".to_string(),
        body: format!("Count it per customer.\n\n{source}\n\n*Written by Goodboy*"),
        assignee_id: None,
        request_id: "0b7a3c52-6f1f-4c67-9f0e-2f4f7a1f0c11".to_string(),
        source: source.to_string(),
        known_urls: Vec::new(),
    }
}

pub(crate) enum Reply {
    Json(u16, Value),
    HangUp,
}

#[derive(Debug, Clone)]
pub(crate) struct Ask {
    pub line: String,
    pub body: Value,
}

pub(crate) struct ScriptedHost {
    pub base: String,
    asks: Arc<Mutex<Vec<Ask>>>,
}

fn body_length(head: &str) -> usize {
    head.lines()
        .filter_map(|line| line.split_once(':'))
        .find(|(name, _)| name.eq_ignore_ascii_case("content-length"))
        .and_then(|(_, value)| value.trim().parse().ok())
        .unwrap_or(0)
}

async fn read_ask(stream: &mut TcpStream) -> Ask {
    let mut held = Vec::new();
    let mut chunk = [0u8; 4096];
    let (head, start) = loop {
        let count = stream.read(&mut chunk).await.expect("read");
        assert!(count > 0, "the request ended before its headers did");
        held.extend_from_slice(&chunk[..count]);
        if let Some(at) = held.windows(4).position(|window| window == b"\r\n\r\n") {
            break (String::from_utf8_lossy(&held[..at]).to_string(), at + 4);
        }
    };
    while held.len() < start + body_length(&head) {
        let count = stream.read(&mut chunk).await.expect("read");
        assert!(count > 0, "the request ended before its body did");
        held.extend_from_slice(&chunk[..count]);
    }
    let line = head.lines().next().unwrap_or("");
    Ask {
        line: line.trim_end_matches(" HTTP/1.1").to_string(),
        body: serde_json::from_slice(&held[start..]).unwrap_or(Value::Null),
    }
}

impl ScriptedHost {
    pub(crate) async fn start(replies: Vec<Reply>) -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").await.expect("bind");
        let base = format!("http://{}", listener.local_addr().expect("addr"));
        let asks = Arc::new(Mutex::new(Vec::new()));
        let sink = Arc::clone(&asks);
        tokio::spawn(async move {
            for reply in replies {
                let (mut stream, _) = listener.accept().await.expect("accept");
                let ask = read_ask(&mut stream).await;
                sink.lock().expect("asks").push(ask);
                let Reply::Json(status, body) = reply else {
                    continue;
                };
                let body = body.to_string();
                let answer = format!(
                    "HTTP/1.1 {status} Stub\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{body}",
                    body.len()
                );
                stream.write_all(answer.as_bytes()).await.expect("write");
                let _ = stream.shutdown().await;
            }
        });
        ScriptedHost { base, asks }
    }

    pub(crate) fn asks(&self) -> Vec<Ask> {
        self.asks.lock().expect("asks").clone()
    }
}
