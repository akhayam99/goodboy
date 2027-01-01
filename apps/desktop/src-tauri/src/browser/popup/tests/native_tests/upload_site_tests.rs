use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use crate::util::lock_or_recover;

const NONCE: &str = "aGFyYm9ybGluZQ";

const PAGE: &str = include_str!("upload_page.html");
const JOBS: &str = include_str!("jobs_page.html");
const WAYS: &str = include_str!("ways_page.html");
const RELAY: &str = "addEventListener('activate', (e) => e.waitUntil(clients.claim())); addEventListener('message', ({ data, ports }) => fetch(data.url, { method: 'PUT', body: data.file }).then(() => ports[0].postMessage(1)));";
const GATE: &str = include_str!("gate_page.html");

#[derive(Clone, Debug)]
pub(super) struct Heard {
    pub(super) line: String,
}

pub(super) struct UploadSite {
    pub(super) site: String,
    pub(super) store: String,
    pub(super) heard: Mutex<Vec<Heard>>,
}

struct Asked {
    method: String,
    path: String,
    origin: String,
}

struct Reply {
    status: &'static str,
    kind: &'static str,
    headers: String,
    body: String,
}

impl Reply {
    fn of(status: &'static str, kind: &'static str, body: String) -> Self {
        Self {
            status,
            kind,
            headers: String::new(),
            body,
        }
    }

    fn shared_with(mut self, origin: &str) -> Self {
        self.headers = format!(
            "Access-Control-Allow-Origin: {origin}\r\nAccess-Control-Allow-Methods: POST, PUT\r\nAccess-Control-Allow-Headers: *\r\n"
        );
        self
    }
}

fn read_ask(stream: &TcpStream) -> Option<Asked> {
    let mut reader = BufReader::new(stream.try_clone().ok()?);
    let mut first = String::new();
    reader.read_line(&mut first).ok()?;
    let mut words = first.split_whitespace();
    let (method, path) = (words.next()?.to_string(), words.next()?.to_string());
    let (mut length, mut origin) = (0_usize, String::new());
    let mut line = String::new();
    while reader.read_line(&mut line).is_ok_and(|read| read > 2) {
        let (name, value) = line.split_once(':').unwrap_or_default();
        match name.to_ascii_lowercase().as_str() {
            "content-length" => length = value.trim().parse().unwrap_or_default(),
            "origin" => origin = value.trim().to_string(),
            _ => {}
        }
        line.clear();
    }
    let mut body = vec![0_u8; length];
    reader.read_exact(&mut body).ok()?;
    Some(Asked {
        method,
        path,
        origin,
    })
}

fn policy_of(store: &str, path: &str) -> String {
    let ending = path.split_once('?').map_or("", |(_, query)| query);
    serde_json::json!({
        "upload_url": format!("{store}/bucket?{ending}"),
        "form": { "key": "assets/42", "policy": "mock" },
        "asset": { "href": "/assets/42" },
        "asset_upload_url": "/upload/42",
    })
    .to_string()
}

fn reply_to(asked: &Asked, sites: &UploadSite) -> Option<Reply> {
    let place = asked.path.split('?').next().unwrap_or_default();
    let is_stuck = |word: &str| asked.path.contains(word);
    match (asked.method.as_str(), place) {
        ("GET", "/request-77") => {
            let mut page = Reply::of("200 OK", "text/html", PAGE.replace("NONCE", NONCE));
            page.headers = format!(
                "Content-Security-Policy: default-src 'none'; base-uri 'self'; connect-src 'self' {}; form-action 'self'; frame-ancestors 'none'; img-src 'self' data: blob:; script-src 'nonce-{NONCE}'; style-src 'unsafe-inline'\r\n",
                sites.store
            );
            Some(page)
        }
        ("GET", "/jobs") => Some(Reply::of(
            "200 OK",
            "text/html",
            JOBS.replace("NONCE", NONCE),
        )),
        ("GET", "/gate" | "/login") => Some(Reply::of(
            "200 OK",
            "text/html",
            GATE.replace("STORE", &sites.store),
        )),
        ("GET", "/ways") => Some(Reply::of(
            "200 OK",
            "text/html",
            WAYS.replace("STORE", &sites.store),
        )),
        ("GET", "/relay.js") => Some(Reply::of("200 OK", "text/javascript", RELAY.to_string())),
        ("GET", "/slow") => {
            std::thread::sleep(Duration::from_millis(1500));
            let rows: Vec<String> = (1..=12).map(|n| format!("Invoice {n}")).collect();
            let body = serde_json::json!(rows).to_string();
            Some(Reply::of("200 OK", "application/json", body))
        }
        ("POST", "/policy") if is_stuck("refused") => Some(Reply::of(
            "422 Unprocessable Entity",
            "application/json",
            "{\"errors\":[\"too large\"]}".into(),
        )),
        ("POST", "/policy") => Some(Reply::of(
            "201 Created",
            "application/json",
            policy_of(&sites.store, &asked.path),
        )),
        ("PUT", "/upload/42") => Some(Reply::of("200 OK", "application/json", "{}".into())),
        ("OPTIONS", "/bucket") => {
            Some(Reply::of("200 OK", "text/plain", String::new()).shared_with(&asked.origin))
        }
        ("POST", "/bucket") if is_stuck("silent") => None,
        ("POST", "/bucket") if is_stuck("broken") => Some(
            Reply::of("503 Service Unavailable", "text/plain", String::new())
                .shared_with(&asked.origin),
        ),
        ("POST" | "PUT", "/bucket") => Some(
            Reply::of("204 No Content", "text/plain", String::new()).shared_with(&asked.origin),
        ),
        _ => Some(Reply::of("404 Not Found", "text/plain", String::new())),
    }
}

fn answer(mut stream: TcpStream, sites: &UploadSite) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
    let Some(asked) = read_ask(&stream) else {
        return;
    };
    lock_or_recover(&sites.heard).push(Heard {
        line: format!("{} {}", asked.method, asked.path),
    });
    let Some(reply) = reply_to(&asked, sites) else {
        std::thread::sleep(Duration::from_secs(120));
        return;
    };
    let _ = stream.write_all(
        format!(
            "HTTP/1.1 {}\r\nContent-Type: {}\r\n{}Content-Length: {}\r\nConnection: close\r\n\r\n{}",
            reply.status,
            reply.kind,
            reply.headers,
            reply.body.len(),
            reply.body
        )
        .as_bytes(),
    );
}

pub(super) fn serve() -> Arc<UploadSite> {
    let site = TcpListener::bind("127.0.0.1:0").expect("site port");
    let store = TcpListener::bind("127.0.0.1:0").expect("store port");
    let port_of = |listener: &TcpListener| listener.local_addr().expect("address").port();
    let sites = Arc::new(UploadSite {
        site: format!("http://localhost:{}", port_of(&site)),
        store: format!("http://127.0.0.1:{}", port_of(&store)),
        heard: Mutex::default(),
    });
    for listener in [site, store] {
        let sites = Arc::clone(&sites);
        std::thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let sites = Arc::clone(&sites);
                std::thread::spawn(move || answer(stream, &sites));
            }
        });
    }
    sites
}
