use std::net::{Ipv4Addr, Ipv6Addr, SocketAddr};
use std::time::Duration;

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpStream, UdpSocket};
use tokio::time::{timeout, timeout_at, Instant};

use super::servers::system_servers;
use super::wire::{query, reply_to, Reply, ReplyParams};
use super::{Lookup, Resolve};
use crate::mail_sender::failure::SenderFailure;
use crate::remote_image::Deadline;

const SERVER_BUDGET: Duration = Duration::from_secs(3);
const LOOKUP_BUDGET: Duration = Duration::from_secs(6);
const MAX_DATAGRAM: usize = 4096;
const MAX_STRANGERS: usize = 16;
const SENDS: u32 = 3;

pub(in crate::mail_sender) struct Resolver {
    pub servers: Vec<SocketAddr>,
    pub server_budget: Duration,
    pub lookup_budget: Duration,
    pub is_supported: bool,
}

impl Resolver {
    pub(in crate::mail_sender) fn system() -> Self {
        let is_supported = !cfg!(windows);
        let servers = is_supported.then(system_servers).unwrap_or_default();
        Self {
            servers,
            server_budget: SERVER_BUDGET,
            lookup_budget: LOOKUP_BUDGET,
            is_supported,
        }
    }
}

enum Attempt {
    Answered(Vec<String>),
    Failed,
    Silent,
}

impl Resolve for Resolver {
    async fn txt(&self, name: &str, deadline: Deadline) -> Result<Lookup, SenderFailure> {
        if !self.is_supported {
            return Ok(Lookup::Unsupported);
        }
        let end = Instant::now() + self.lookup_budget.min(deadline.remaining());
        let mut is_silent = !self.servers.is_empty();
        for server in &self.servers {
            let now = Instant::now();
            if now >= end {
                break;
            }
            match ask(*server, name, end.min(now + self.server_budget)).await {
                Attempt::Answered(texts) => return Ok(Lookup::Texts(texts)),
                Attempt::Failed => is_silent = false,
                Attempt::Silent => {}
            }
        }
        if is_silent {
            return Err(SenderFailure::Timeout(format!(
                "the DNS server did not answer about {name}"
            )));
        }
        Err(SenderFailure::Network(format!("could not look up {name}")))
    }
}

async fn ask(server: SocketAddr, name: &str, end: Instant) -> Attempt {
    let pause = end.saturating_duration_since(Instant::now()) / SENDS;
    match timeout_at(end, exchange(server, name, pause)).await {
        Ok(Some(Reply::Texts(texts))) => Attempt::Answered(texts),
        Ok(_) => Attempt::Failed,
        Err(_) => Attempt::Silent,
    }
}

async fn exchange(server: SocketAddr, name: &str, pause: Duration) -> Option<Reply> {
    let question = Question::about(name)?;
    let reply = over_udp(server, &question, pause).await?;
    if reply != Reply::Truncated {
        return Some(reply);
    }
    over_tcp(server, &question).await
}

struct Question<'a> {
    id: u16,
    name: &'a str,
    packet: Vec<u8>,
}

impl<'a> Question<'a> {
    fn about(name: &'a str) -> Option<Self> {
        let id: u16 = rand::random();
        let packet = query(id, name)?;
        Some(Self { id, name, packet })
    }

    fn reply_in(&self, packet: &[u8]) -> Option<Reply> {
        reply_to(ReplyParams {
            packet,
            id: self.id,
            name: self.name,
        })
    }
}

async fn over_udp(server: SocketAddr, question: &Question<'_>, pause: Duration) -> Option<Reply> {
    let local: SocketAddr = match server {
        SocketAddr::V4(_) => (Ipv4Addr::UNSPECIFIED, 0).into(),
        SocketAddr::V6(_) => (Ipv6Addr::UNSPECIFIED, 0).into(),
    };
    let socket = UdpSocket::bind(local).await.ok()?;
    socket.connect(server).await.ok()?;
    for _ in 1..SENDS {
        socket.send(&question.packet).await.ok()?;
        if let Ok(reply) = timeout(pause, receive(&socket, question)).await {
            return reply;
        }
    }
    socket.send(&question.packet).await.ok()?;
    receive(&socket, question).await
}

async fn receive(socket: &UdpSocket, question: &Question<'_>) -> Option<Reply> {
    let mut buffer = [0u8; MAX_DATAGRAM];
    for _ in 0..MAX_STRANGERS {
        let size = socket.recv(&mut buffer).await.ok()?;
        let reply = question.reply_in(&buffer[..size]);
        if reply.is_some() {
            return reply;
        }
    }
    None
}

async fn over_tcp(server: SocketAddr, question: &Question<'_>) -> Option<Reply> {
    let mut stream = TcpStream::connect(server).await.ok()?;
    let mut message = u16::try_from(question.packet.len())
        .ok()?
        .to_be_bytes()
        .to_vec();
    message.extend_from_slice(&question.packet);
    stream.write_all(&message).await.ok()?;
    let size = stream.read_u16().await.ok()?;
    let mut packet = vec![0; usize::from(size)];
    stream.read_exact(&mut packet).await.ok()?;
    question.reply_in(&packet)
}
