use std::io::{Read, Write};
use std::net::TcpListener;
use std::thread::JoinHandle;

use reqwest::Url;

use super::{is_allowed_hop, started_at, HttpSource};
use crate::meeting_recorder::download::{DownloadError, ModelSource};

fn response(status_line: &str, headers: &[(&str, String)], body: &[u8]) -> Vec<u8> {
    let extra: String = headers
        .iter()
        .map(|(name, value)| format!("{name}: {value}\r\n"))
        .collect();
    let mut bytes = format!(
        "HTTP/1.1 {status_line}\r\n{extra}Content-Length: {}\r\nConnection: close\r\n\r\n",
        body.len()
    )
    .into_bytes();
    bytes.extend_from_slice(body);
    bytes
}

fn serve(answers: Vec<Vec<u8>>) -> (String, JoinHandle<Vec<String>>) {
    let listener = TcpListener::bind("127.0.0.1:0").expect("bind");
    let base = format!("http://{}/model.bin", listener.local_addr().expect("addr"));
    let handle = std::thread::spawn(move || {
        let mut requests = Vec::new();
        for answer in answers {
            let (mut socket, _) = listener.accept().expect("accept");
            let mut buffer = [0_u8; 4_096];
            let read = socket.read(&mut buffer).unwrap_or(0);
            requests.push(String::from_utf8_lossy(&buffer[..read]).to_string());
            socket.write_all(&answer).expect("answer");
        }
        requests
    });
    (base, handle)
}

fn read_all(source: &HttpSource, url: &str, from: u64) -> Result<(u64, Vec<u8>), DownloadError> {
    let fetched = source.fetch(url, from)?;
    let mut body = Vec::new();
    let mut reader = fetched.body;
    reader.read_to_end(&mut body).expect("read the body");
    Ok((fetched.offset, body))
}

#[test]
fn a_plain_get_answers_from_zero_and_sends_no_range() {
    let (url, server) = serve(vec![response("200 OK", &[], b"abcdef")]);
    let (offset, body) = read_all(&HttpSource::plain_for_tests(), &url, 0).expect("fetch");
    assert_eq!((offset, body.as_slice()), (0, b"abcdef".as_slice()));
    let requests = server.join().expect("server");
    assert!(!requests[0].to_ascii_lowercase().contains("range:"));
}

#[test]
fn a_resume_sends_a_range_and_reads_a_partial_answer() {
    let (url, server) = serve(vec![response(
        "206 Partial Content",
        &[("Content-Range", "bytes 4-5/6".to_string())],
        b"ef",
    )]);
    let (offset, body) = read_all(&HttpSource::plain_for_tests(), &url, 4).expect("fetch");
    assert_eq!((offset, body.as_slice()), (4, b"ef".as_slice()));
    let requests = server.join().expect("server");
    assert!(requests[0].to_ascii_lowercase().contains("range: bytes=4-"));
}

#[test]
fn a_server_that_ignores_the_range_restarts_from_zero() {
    let (url, _server) = serve(vec![response("200 OK", &[], b"abcdef")]);
    let (offset, body) = read_all(&HttpSource::plain_for_tests(), &url, 4).expect("fetch");
    assert_eq!((offset, body.len()), (0, 6));
}

#[test]
fn a_partial_answer_from_the_wrong_offset_is_refused() {
    let (url, _server) = serve(vec![response(
        "206 Partial Content",
        &[("Content-Range", "bytes 0-5/6".to_string())],
        b"abcdef",
    )]);
    let error = read_all(&HttpSource::plain_for_tests(), &url, 4).expect_err("refused");
    assert!(matches!(error, DownloadError::Network(_)));
}

#[test]
fn an_expired_link_is_a_network_error_that_names_it() {
    let (url, _server) = serve(vec![response("403 Forbidden", &[], b"expired")]);
    let error = read_all(&HttpSource::plain_for_tests(), &url, 0).expect_err("refused");
    match error {
        DownloadError::Network(message) => assert!(message.contains("expired"), "{message}"),
        other => panic!("unexpected {other:?}"),
    }
}

#[test]
fn a_missing_asset_is_a_network_error_that_names_it() {
    let (url, _server) = serve(vec![response("404 Not Found", &[], b"")]);
    let error = read_all(&HttpSource::plain_for_tests(), &url, 0).expect_err("refused");
    match error {
        DownloadError::Network(message) => assert!(message.contains("not found"), "{message}"),
        other => panic!("unexpected {other:?}"),
    }
}

#[test]
fn a_closed_port_is_a_network_error() {
    let listener = TcpListener::bind("127.0.0.1:0").expect("bind");
    let url = format!("http://{}/model.bin", listener.local_addr().expect("addr"));
    drop(listener);
    let error = read_all(&HttpSource::plain_for_tests(), &url, 0).expect_err("closed");
    assert!(matches!(error, DownloadError::Network(_)));
}

#[test]
fn the_production_source_refuses_an_address_off_the_model_host() {
    let source = HttpSource::new().expect("client");
    for url in [
        "http://github.com/acme/model.bin",
        "https://cdn.northwind.dev/model.bin",
        "not a url",
    ] {
        let error = source.fetch(url, 0).err().expect("refused");
        assert!(matches!(error, DownloadError::Network(_)), "{url}");
    }
}

#[test]
fn only_the_model_host_and_its_cdn_are_followed_and_only_over_https() {
    let allowed = |text: &str| is_allowed_hop(&Url::parse(text).expect("url"));
    assert!(allowed(
        "https://github.com/acme/goodboy/releases/download/t/f"
    ));
    assert!(allowed("https://release-assets.githubusercontent.com/x"));
    assert!(allowed("https://objects.githubusercontent.com/x"));
    assert!(!allowed("http://github.com/x"));
    assert!(!allowed("https://evilgithub.com/x"));
    assert!(!allowed("https://github.com.northwind.dev/x"));
    assert!(!allowed("https://githubusercontent.com.northwind.dev/x"));
}

#[test]
fn a_content_range_start_is_read() {
    assert_eq!(started_at("bytes 4-5/6"), Some(4));
    assert_eq!(started_at("bytes */6"), None);
    assert_eq!(started_at("items 4-5/6"), None);
}
