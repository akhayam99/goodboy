use super::*;
use crate::mail::imap::bodystructure::Leaf;
use crate::mail::message::body_text;
use crate::mail::mime::headers::Headers;

fn request(subject: &str, text: &str) -> MailDraftRequest {
    MailDraftRequest {
        account: MailAccount {
            id: "0123456789abcdef0123456789abcdef".to_string(),
            address: "ana@acme.example".to_string(),
            host: "imap.acme.example".to_string(),
            port: 993,
            created_at: 0,
            source: MailSource::Imap,
            mac_id: None,
        },
        to: "bo@northwind.example".to_string(),
        subject: subject.to_string(),
        text: text.to_string(),
        in_reply_to: Some("two@northwind.example".to_string()),
        in_reply_to_uid: None,
        refs: vec![
            "one@northwind.example".to_string(),
            "uid:inbox:4".to_string(),
            "two@northwind.example".to_string(),
        ],
    }
}

fn compose(request: &MailDraftRequest) -> Result<String, MailError> {
    let stamp = Stamp {
        id: "abc",
        now: 1_766_657_100_000,
    };
    composed("ana@acme.example", request, &stamp).map(|bytes| String::from_utf8(bytes).unwrap())
}

#[test]
fn a_draft_is_a_complete_message_with_its_thread() {
    let message = compose(&request("Re: Preventivo", "Ciao Bo,\nva bene = s\u{ec}. ")).unwrap();
    assert_eq!(
        message,
        "Date: Thu, 25 Dec 2025 10:05:00 +0000\r\nFrom: ana@acme.example\r\nTo: bo@northwind.example\r\nSubject: Re: Preventivo\r\nMessage-ID: <abc@acme.example>\r\nIn-Reply-To: <two@northwind.example>\r\nReferences: <one@northwind.example>\r\n <two@northwind.example>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\nCiao Bo,\r\nva bene =3D s=C3=AC.=20\r\n"
    );
}

#[test]
fn a_long_accented_subject_and_body_read_back_the_same() {
    let subject = "Perch\u{e9} la fattura di dicembre \u{e8} pi\u{f9} alta? ".repeat(4);
    let text = format!("{}\n\tfine\u{1f415}", "lunghissima riga \u{e0} ".repeat(30));
    let message = compose(&request(subject.trim(), &text)).unwrap();
    assert!(
        message.split("\r\n").all(|line| line.len() <= 76),
        "{message}"
    );
    assert!(message.is_ascii());
    let headers = Headers::parse(message.as_bytes());
    assert_eq!(headers.text("subject"), subject.trim());
    let body = message.split_once("\r\n\r\n").unwrap().1;
    let leaf = Leaf {
        section: "1".to_string(),
        mime_type: "text/plain".to_string(),
        params: vec![("charset".to_string(), b"utf-8".to_vec())],
        encoding: "quoted-printable".to_string(),
        size: body.len() as u64,
        is_attached: false,
        disposition_params: Vec::new(),
        version_of: None,
    };
    assert_eq!(body_text(&leaf, body.as_bytes(), 10_000).text, text);
}

#[test]
fn a_line_break_in_any_header_value_is_refused() {
    let break_in = "x\r\nBcc: eve@cascadia.example";
    let mut subject = request(break_in, "t");
    subject.in_reply_to = None;
    let mut to = request("s", "t");
    to.to = break_in.to_string();
    let mut parent = request("s", "t");
    parent.in_reply_to = Some(break_in.to_string());
    let mut refs = request("s", "t");
    refs.refs = vec![break_in.to_string()];
    let mut two = request("s", "t");
    two.to = "a@acme.example, b@acme.example".to_string();
    for bad in [subject, to, parent, refs, two] {
        assert!(matches!(compose(&bad), Err(MailError::Refused(_))));
    }
}

#[test]
fn a_draft_past_the_cap_is_refused() {
    let huge = "a".repeat(MAX_TEXT_BYTES + 1);
    assert!(compose(&request("s", &huge)).is_err());
}
