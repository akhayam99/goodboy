use std::sync::{Arc, Mutex};

use tokio::io::{AsyncReadExt, AsyncWriteExt};

#[derive(Clone)]
pub(crate) struct StubAnswer {
    pub path: &'static str,
    pub status: u16,
    pub headers: &'static [(&'static str, &'static str)],
    pub body: &'static str,
}

pub(crate) const fn answer(path: &'static str, status: u16, body: &'static str) -> StubAnswer {
    StubAnswer {
        path,
        status,
        headers: &[],
        body,
    }
}

pub(crate) struct StubHost {
    pub base: String,
    seen: Arc<Mutex<Vec<String>>>,
}

async fn read_head(stream: &mut tokio::net::TcpStream) -> String {
    let mut held = Vec::new();
    let mut chunk = [0u8; 4096];
    while let Ok(count) = stream.read(&mut chunk).await {
        if count == 0 {
            break;
        }
        held.extend_from_slice(&chunk[..count]);
        if held.windows(4).any(|window| window == b"\r\n\r\n") {
            break;
        }
    }
    String::from_utf8_lossy(&held).into_owned()
}

fn render(found: Option<&StubAnswer>) -> String {
    let Some(found) = found else {
        return "HTTP/1.1 404 Not Found\r\ncontent-length: 0\r\nconnection: close\r\n\r\n"
            .to_string();
    };
    let headers: String = found
        .headers
        .iter()
        .map(|(name, value)| format!("{name}: {value}\r\n"))
        .collect();
    format!(
        "HTTP/1.1 {} Stub\r\ncontent-type: application/json\r\n{}content-length: {}\r\nconnection: close\r\n\r\n{}",
        found.status,
        headers,
        found.body.len(),
        found.body
    )
}

impl StubHost {
    pub(crate) async fn start(answers: Vec<StubAnswer>) -> Self {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let seen = Arc::new(Mutex::new(Vec::new()));
        let sink = Arc::clone(&seen);
        tokio::spawn(async move {
            while let Ok((mut stream, _)) = listener.accept().await {
                let head = read_head(&mut stream).await;
                let target = head.split_whitespace().nth(1).unwrap_or("").to_string();
                let path = target.split('?').next().unwrap_or("");
                let reply = render(answers.iter().find(|entry| entry.path == path));
                sink.lock().unwrap().push(target.clone());
                let _ = stream.write_all(reply.as_bytes()).await;
                let _ = stream.shutdown().await;
            }
        });
        StubHost { base, seen }
    }

    pub(crate) fn seen(&self) -> Vec<String> {
        self.seen.lock().unwrap().clone()
    }
}
