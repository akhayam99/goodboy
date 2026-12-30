use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::broadcast;
use tokio::task::JoinHandle;

use crate::mail::account::{Deps, Limits};
use crate::mail::dial::{BoxStream, DialFuture, Dialer};
use crate::mail::endpoint::Endpoint;
use crate::mail::vault::test_support::FakeVault;
use crate::mail::wire::{MailAccount, MailConnectRequest};
use crate::util::now_ms;

pub(super) const HOST: &str = "imap.harborline.example";
pub(super) const ADDRESS: &str = "ana@harborline.example";
pub(super) const PASSWORD: &str = "p \"q\" \\ {9} ) \u{e8}";
pub(super) const INBOX: &str = "INBOX";
pub(super) const SENT: &str = "Posta inviata";
pub(super) const DRAFTS: &str = "Bozze";

#[derive(Clone)]
pub(super) struct FakeMail {
    pub uid: u32,
    pub date: &'static str,
    pub header: String,
    pub structure: String,
    pub parts: Vec<(&'static str, String)>,
}

pub(super) fn plain_mail(uid: u32, subject: &str, body: &str) -> FakeMail {
    FakeMail {
        uid,
        date: "20-Dec-2026 09:00:00 +0100",
        header: format!(
            "Message-ID: <m{uid}@harborline.example>\r\nFrom: Bo <bo@northwind.example>\r\nTo: {ADDRESS}\r\nSubject: {subject}\r\n\r\n"
        ),
        structure: format!(
            "(\"text\" \"plain\" (\"charset\" \"utf-8\") NIL NIL \"7bit\" {} 1 NIL NIL NIL NIL)",
            body.len()
        ),
        parts: vec![("1", body.to_string())],
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum Fault {
    HangUp(&'static str),
    Silence(&'static str),
    HugeLiteral,
    ShortLiteral,
    RefuseUid(u32),
    HangUpOnUid(u32),
    SilenceOnUid(u32),
}

fn asks_for(command: &str, uid: u32) -> bool {
    command
        .strip_prefix("UID FETCH ")
        .and_then(|rest| rest.split(' ').next())
        .is_some_and(|set| set.split(',').any(|found| found == uid.to_string()))
}

#[derive(Clone)]
pub(super) struct Script {
    pub capabilities: &'static str,
    pub refusal: &'static str,
    pub user: &'static str,
    pub boxes: Vec<(&'static str, &'static str)>,
    pub inbox: Vec<FakeMail>,
    pub sent: Vec<FakeMail>,
    pub fault: Option<Fault>,
    pub is_noisy: bool,
    pub is_split: bool,
    pub validity: u32,
    pub delay: Duration,
}

impl Default for Script {
    fn default() -> Self {
        Self {
            capabilities: "IMAP4rev1 IDLE",
            refusal: "done",
            user: ADDRESS,
            boxes: vec![
                (INBOX, "\\HasNoChildren"),
                (SENT, "\\HasNoChildren \\Sent"),
                (DRAFTS, "\\HasNoChildren \\Drafts"),
            ],
            inbox: Vec::new(),
            sent: Vec::new(),
            fault: None,
            is_noisy: false,
            is_split: false,
            validity: 1,
            delay: Duration::ZERO,
        }
    }
}

#[derive(Default)]
pub(super) struct Record {
    pub commands: Mutex<Vec<String>>,
    pub appended: Mutex<Vec<(String, String, String)>>,
    pub opened: AtomicUsize,
    pub closed: AtomicUsize,
}

pub(super) struct FakeServer {
    pub record: Arc<Record>,
    pub news: broadcast::Sender<String>,
    address: std::net::SocketAddr,
    task: JoinHandle<()>,
}

impl Drop for FakeServer {
    fn drop(&mut self) {
        self.task.abort();
    }
}

struct Command {
    tag: String,
    text: String,
    literals: Vec<Vec<u8>>,
}

struct Connection {
    socket: TcpStream,
    held: Vec<u8>,
    script: Script,
    record: Arc<Record>,
    news: broadcast::Receiver<String>,
    mailbox: String,
}

impl Connection {
    async fn receive(&mut self) -> Option<()> {
        let mut chunk = [0u8; 64 * 1024];
        let count = self.socket.read(&mut chunk).await.ok()?;
        if count == 0 {
            return None;
        }
        if !self.script.delay.is_zero() {
            tokio::time::sleep(self.script.delay).await;
        }
        self.held.extend_from_slice(&chunk[..count]);
        Some(())
    }

    async fn line(&mut self) -> Option<Vec<u8>> {
        loop {
            if let Some(end) = self.held.iter().position(|byte| *byte == b'\n') {
                let mut line: Vec<u8> = self.held.drain(..=end).collect();
                while matches!(line.last(), Some(b'\r' | b'\n')) {
                    line.pop();
                }
                return Some(line);
            }
            self.receive().await?;
        }
    }

    async fn exact(&mut self, length: usize) -> Option<Vec<u8>> {
        while self.held.len() < length {
            self.receive().await?;
        }
        Some(self.held.drain(..length).collect())
    }

    async fn send(&mut self, bytes: &[u8]) -> Option<()> {
        if !self.script.is_split {
            self.socket.write_all(bytes).await.ok()?;
            return Some(());
        }
        for piece in bytes.chunks(7) {
            self.socket.write_all(piece).await.ok()?;
            self.socket.flush().await.ok()?;
            tokio::task::yield_now().await;
        }
        Some(())
    }

    async fn command(&mut self) -> Option<Command> {
        let mut text = String::new();
        let mut literals = Vec::new();
        loop {
            let line = String::from_utf8(self.line().await?).ok()?;
            let literal = line
                .strip_suffix('}')
                .and_then(|head| head.rsplit_once('{'))
                .and_then(|(head, length)| Some((head, length.parse::<usize>().ok()?)));
            let Some((head, length)) = literal else {
                text.push_str(&line);
                break;
            };
            text.push_str(head);
            text.push('?');
            self.send(b"+ go on\r\n").await?;
            literals.push(self.exact(length).await?);
        }
        let (tag, text) = text.split_once(' ')?;
        Some(Command {
            tag: tag.to_string(),
            text: text.to_string(),
            literals,
        })
    }

    fn mails(&self) -> &[FakeMail] {
        match self.mailbox.as_str() {
            INBOX => &self.script.inbox,
            SENT => &self.script.sent,
            _ => &[],
        }
    }

    fn fetch_reply(&self, arguments: &str) -> Vec<u8> {
        let (set, items) = arguments.split_once(' ').unwrap_or_default();
        let wanted: Vec<u32> = set.split(',').filter_map(|uid| uid.parse().ok()).collect();
        let mut out = Vec::new();
        for (index, mail) in self.mails().iter().enumerate() {
            if !wanted.contains(&mail.uid) {
                continue;
            }
            let mut head = format!("* {} FETCH (UID {}", index + 1, mail.uid);
            if items.contains("INTERNALDATE") {
                head.push_str(&format!(" INTERNALDATE \"{}\" RFC822.SIZE 10", mail.date));
            }
            out.extend_from_slice(head.as_bytes());
            let literal = |name: String, body: &str, out: &mut Vec<u8>| {
                out.extend_from_slice(format!(" {name}<0> {{{}}}\r\n", body.len()).as_bytes());
                out.extend_from_slice(body.as_bytes());
            };
            if items.contains("BODY.PEEK[HEADER]") {
                literal("BODY[HEADER]".to_string(), &mail.header, &mut out);
            }
            for (section, body) in &mail.parts {
                let asked = format!("BODY.PEEK[{section}]<0.");
                let Some(at) = items.find(&asked) else {
                    continue;
                };
                let limit: usize = items[at + asked.len()..]
                    .split('>')
                    .next()
                    .and_then(|limit| limit.parse().ok())
                    .unwrap_or(0);
                let mut end = body.len().min(limit);
                while !body.is_char_boundary(end) {
                    end -= 1;
                }
                literal(format!("BODY[{section}]"), &body[..end], &mut out);
            }
            if items.contains("BODYSTRUCTURE") {
                out.extend_from_slice(format!(" BODYSTRUCTURE {}", mail.structure).as_bytes());
            }
            out.extend_from_slice(b")\r\n");
        }
        out
    }

    async fn answer(&mut self, command: &Command) -> Option<()> {
        let Command {
            tag,
            text,
            literals,
        } = command;
        let literal = |index: usize| -> Option<String> {
            Some(String::from_utf8_lossy(literals.get(index)?).into_owned())
        };
        let verb = text.split(' ').next().unwrap_or_default();
        if self.script.is_noisy {
            self.send(b"* OK [ALERT] \"unbalanced (\r\n* XAPPLEPUSHSERVICE a {3}\r\nxyz\r\n* 3 RECENT\r\n* FLAGS (\\Seen)\r\n* 1 FETCH (UID 3 FLAGS (\\Seen))\r\n* 2 FETCH (UID 9 FLAGS (\\Seen))\r\n")
                .await?;
        }
        let mut reply = Vec::new();
        let mut status = "OK";
        let mut said = "done";
        match verb {
            "CAPABILITY" => reply.extend_from_slice(
                format!("* CAPABILITY {}\r\n", self.script.capabilities).as_bytes(),
            ),
            "LOGIN" => {
                let is_known = literal(0).as_deref() == Some(self.script.user);
                if !is_known || literal(1).as_deref() != Some(PASSWORD) {
                    status = "NO";
                    said = self.script.refusal;
                }
            }
            "LIST" => {
                for (name, flags) in &self.script.boxes {
                    reply.extend_from_slice(
                        format!("* LIST ({flags}) \"/\" \"{name}\"\r\n").as_bytes(),
                    );
                }
            }
            "EXAMINE" => {
                self.mailbox = literal(0)?;
                reply.extend_from_slice(
                    format!("* OK [UIDVALIDITY {}] ok\r\n", self.script.validity).as_bytes(),
                );
            }
            "NOOP" => {
                while let Ok(line) = self.news.try_recv() {
                    reply.extend_from_slice(format!("{line}\r\n").as_bytes());
                }
            }
            "UID" if text.starts_with("UID SEARCH") => {
                let uids: String = self
                    .mails()
                    .iter()
                    .map(|mail| format!(" {}", mail.uid))
                    .collect();
                reply.extend_from_slice(format!("* SEARCH{uids}\r\n").as_bytes());
            }
            "UID" => reply = self.fetch_reply(text.strip_prefix("UID FETCH ")?),
            "APPEND" => {
                self.record
                    .appended
                    .lock()
                    .unwrap()
                    .push((literal(0)?, text.clone(), literal(1)?))
            }
            "IDLE" => {
                self.send(b"+ idling\r\n").await?;
                loop {
                    let mut chunk = [0u8; 64];
                    tokio::select! {
                        read = self.socket.read(&mut chunk) => {
                            let count = read.ok()?;
                            if count == 0 {
                                return None;
                            }
                            self.held.extend_from_slice(&chunk[..count]);
                            if self.held.ends_with(b"DONE\r\n") {
                                self.held.clear();
                                break;
                            }
                        }
                        line = self.news.recv() => {
                            let line = line.ok()?;
                            if line == "hang up" {
                                return None;
                            }
                            self.send(format!("{line}\r\n").as_bytes()).await?;
                        }
                    }
                }
                self.record
                    .commands
                    .lock()
                    .unwrap()
                    .push("DONE".to_string());
            }
            _ => status = "BAD",
        }
        self.send(&reply).await?;
        self.send(format!("{tag} {status} {said}\r\n").as_bytes())
            .await
    }

    async fn serve(mut self) -> Option<()> {
        self.send(b"* OK Harborline mail ready\r\n").await?;
        loop {
            let command = self.command().await?;
            self.record
                .commands
                .lock()
                .unwrap()
                .push(command.text.clone());
            let is_hit = |word: &str| command.text.starts_with(word);
            match self.script.fault {
                Some(Fault::RefuseUid(uid)) if asks_for(&command.text, uid) => {
                    self.send(format!("{} NO not that one\r\n", command.tag).as_bytes())
                        .await?;
                    continue;
                }
                Some(Fault::HangUpOnUid(uid)) if asks_for(&command.text, uid) => return None,
                Some(Fault::SilenceOnUid(uid)) if asks_for(&command.text, uid) => {
                    tokio::time::sleep(Duration::from_secs(60)).await;
                }
                Some(Fault::HangUp(word)) if is_hit(word) => return None,
                Some(Fault::Silence(word)) if is_hit(word) => {
                    tokio::time::sleep(Duration::from_secs(60)).await;
                }
                Some(Fault::HugeLiteral) if is_hit("UID FETCH") => {
                    self.send(b"* 1 FETCH (UID 1 BODY[HEADER] {999999999}\r\n")
                        .await?;
                    tokio::time::sleep(Duration::from_secs(60)).await;
                }
                Some(Fault::ShortLiteral) if is_hit("UID FETCH") => {
                    self.send(b"* 1 FETCH (UID 1 BODY[HEADER] {500}\r\nshort)\r\n")
                        .await?;
                    self.send(format!("{} OK done\r\n", command.tag).as_bytes())
                        .await?;
                    continue;
                }
                _ => {}
            }
            self.answer(&command).await?;
        }
    }
}

impl FakeServer {
    pub(super) async fn start(script: Script) -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = listener.local_addr().unwrap();
        let record = Arc::new(Record::default());
        let (news, _) = broadcast::channel(64);
        let (shared, sender) = (record.clone(), news.clone());
        let task = tokio::spawn(async move {
            loop {
                let Ok((socket, _)) = listener.accept().await else {
                    return;
                };
                shared.opened.fetch_add(1, Ordering::SeqCst);
                let connection = Connection {
                    socket,
                    held: Vec::new(),
                    script: script.clone(),
                    record: shared.clone(),
                    news: sender.subscribe(),
                    mailbox: String::new(),
                };
                let record = shared.clone();
                tokio::spawn(async move {
                    connection.serve().await;
                    record.closed.fetch_add(1, Ordering::SeqCst);
                });
            }
        });
        Self {
            record,
            news,
            address,
            task,
        }
    }

    pub(super) fn commands(&self) -> Vec<String> {
        self.record.commands.lock().unwrap().clone()
    }

    pub(super) fn open_connections(&self) -> usize {
        self.record.opened.load(Ordering::SeqCst) - self.record.closed.load(Ordering::SeqCst)
    }

    pub(super) fn deps(&self) -> (Deps, Arc<FakeVault>) {
        let vault = Arc::new(FakeVault::default());
        let deps = Deps {
            vault: vault.clone(),
            dialer: Arc::new(PlainDialer {
                address: self.address,
            }),
            mac: Arc::new(crate::mail::mac::native::NativeMail),
            mac_line: crate::mail::mac::line::MacLine::default(),
            limits: Limits {
                step: Duration::from_millis(800),
                account: Duration::from_millis(2_500),
                mac_account: Duration::from_millis(2_500),
                mac_wait: Duration::from_millis(2_500),
                recent: Duration::from_secs(120),
                slice: Duration::from_secs(30),
                cache_bytes: 16 * 1024 * 1024,
            },
            cache: Arc::default(),
            wall: Arc::new(now_ms),
        };
        (deps, vault)
    }
}

struct PlainDialer {
    address: std::net::SocketAddr,
}

impl Dialer for PlainDialer {
    fn dial<'a>(&'a self, _endpoint: &'a Endpoint) -> DialFuture<'a> {
        Box::pin(async move {
            let stream = TcpStream::connect(self.address).await.unwrap();
            Ok(Box::new(stream) as BoxStream)
        })
    }
}

pub(super) fn connect_request() -> MailConnectRequest {
    MailConnectRequest {
        address: ADDRESS.to_string(),
        host: HOST.to_string(),
        port: 993,
        password: PASSWORD.to_string(),
    }
}

pub(super) async fn connected(deps: &Deps) -> MailAccount {
    crate::mail::connect::connect_with(connect_request(), deps)
        .await
        .unwrap()
}

pub(super) async fn eventually(check: impl Fn() -> bool) {
    for _ in 0..400 {
        if check() {
            return;
        }
        tokio::time::sleep(Duration::from_millis(5)).await;
    }
    panic!("the condition never held");
}
