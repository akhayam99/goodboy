use std::net::SocketAddr;
use std::time::Duration;

use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, UdpSocket};

use super::dns_packet::Packet;
use super::fake_web::{Answer, FakeWeb};
use super::mint::{pem, Authority, LeafSpec, NOW};
use super::{packed, Scratch};
use crate::mail_sender::dns::{Lookup, Resolve, Resolver};
use crate::mail_sender::domain::Domain;
use crate::mail_sender::failure::SenderFailure;
use crate::mail_sender::logo::{sender_logo, LogoParams};
use crate::remote_image::Deadline;

const NAME: &str = "default._bimi.acme.example";
const RECORD: &str = "v=BIMI1; a=https://forged.northwind.example/m.pem";

#[derive(Clone, Copy)]
enum Behaviour {
    Answers,
    Truncates,
    WrongId,
    WrongSource,
    ServerFailure,
    NoSuchName,
    Silent,
    LosesFirst,
}

fn answer(behaviour: Behaviour, id: u16) -> Option<Vec<u8>> {
    let good = Packet::answering(id, NAME).text(NAME, &[RECORD]);
    let packet = match behaviour {
        Behaviour::Answers | Behaviour::WrongSource | Behaviour::LosesFirst => good,
        Behaviour::Truncates => Packet::answering(id, NAME).truncated(),
        Behaviour::WrongId => Packet::answering(id.wrapping_add(1), NAME).text(NAME, &[RECORD]),
        Behaviour::ServerFailure => Packet::answering(id, NAME).code(2),
        Behaviour::NoSuchName => Packet::answering(id, NAME).code(3),
        Behaviour::Silent => return None,
    };
    Some(packet.bytes())
}

async fn port_of_tcp() -> Option<(TcpListener, UdpSocket)> {
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    let socket = UdpSocket::bind(address).await.ok()?;
    Some((listener, socket))
}

async fn port_of_udp() -> Option<(TcpListener, UdpSocket)> {
    let socket = UdpSocket::bind("127.0.0.1:0").await.unwrap();
    let address = socket.local_addr().unwrap();
    let listener = TcpListener::bind(address).await.ok()?;
    Some((listener, socket))
}

async fn same_port() -> (TcpListener, UdpSocket) {
    for _ in 0..64 {
        if let Some(found) = port_of_tcp().await {
            return found;
        }
        if let Some(found) = port_of_udp().await {
            return found;
        }
    }
    panic!("no port free for both transports");
}

async fn server(behaviour: Behaviour) -> SocketAddr {
    let (listener, socket) = same_port().await;
    let address = listener.local_addr().unwrap();
    tokio::spawn(async move {
        let mut buffer = [0u8; 512];
        let mut is_first = true;
        while let Ok((_, from)) = socket.recv_from(&mut buffer).await {
            if std::mem::take(&mut is_first) && matches!(behaviour, Behaviour::LosesFirst) {
                continue;
            }
            let id = u16::from_be_bytes([buffer[0], buffer[1]]);
            let Some(packet) = answer(behaviour, id) else {
                continue;
            };
            if matches!(behaviour, Behaviour::WrongSource) {
                let other = UdpSocket::bind("127.0.0.1:0").await.unwrap();
                other.send_to(&packet, from).await.unwrap();
                continue;
            }
            socket.send_to(&packet, from).await.unwrap();
        }
    });
    tokio::spawn(async move {
        while let Ok((mut stream, _)) = listener.accept().await {
            let size = stream.read_u16().await.unwrap();
            let mut question = vec![0; usize::from(size)];
            stream.read_exact(&mut question).await.unwrap();
            let id = u16::from_be_bytes([question[0], question[1]]);
            let packet = answer(Behaviour::Answers, id).unwrap();
            stream.write_u16(packet.len() as u16).await.unwrap();
            stream.write_all(&packet).await.unwrap();
        }
    });
    address
}

fn resolver(servers: Vec<SocketAddr>) -> Resolver {
    Resolver {
        servers,
        server_budget: Duration::from_millis(200),
        lookup_budget: Duration::from_millis(900),
        is_supported: true,
    }
}

async fn look_up(behaviours: &[Behaviour]) -> Result<Lookup, SenderFailure> {
    let mut servers = Vec::new();
    for behaviour in behaviours {
        servers.push(server(*behaviour).await);
    }
    resolver(servers)
        .txt(NAME, Deadline::after(Duration::from_secs(5)))
        .await
}

fn found() -> Lookup {
    Lookup::Texts(vec![RECORD.to_string()])
}

#[tokio::test]
async fn an_answer_is_read_over_udp_and_over_tcp_when_it_is_cut() {
    assert_eq!(look_up(&[Behaviour::Answers]).await.unwrap(), found());
    assert_eq!(look_up(&[Behaviour::Truncates]).await.unwrap(), found());
}

#[tokio::test]
async fn a_lost_question_is_asked_again_within_the_same_budget() {
    assert_eq!(look_up(&[Behaviour::LosesFirst]).await.unwrap(), found());
}

#[tokio::test]
async fn a_missing_name_is_nothing_and_not_an_error() {
    assert_eq!(
        look_up(&[Behaviour::NoSuchName]).await.unwrap(),
        Lookup::Texts(Vec::new())
    );
}

#[tokio::test]
async fn an_answer_with_another_id_or_from_another_port_is_ignored() {
    for behaviour in [Behaviour::WrongId, Behaviour::WrongSource] {
        assert_eq!(look_up(&[behaviour]).await.unwrap_err().kind(), "timeout");
    }
}

#[tokio::test]
async fn silence_and_server_failure_are_errors_and_the_next_server_is_asked() {
    assert_eq!(
        look_up(&[Behaviour::Silent]).await.unwrap_err().kind(),
        "timeout"
    );
    assert_eq!(
        look_up(&[Behaviour::ServerFailure])
            .await
            .unwrap_err()
            .kind(),
        "network"
    );
    for first in [Behaviour::Silent, Behaviour::ServerFailure] {
        assert_eq!(
            look_up(&[first, Behaviour::Answers]).await.unwrap(),
            found()
        );
    }
    assert_eq!(look_up(&[]).await.unwrap_err().kind(), "network");
}

#[tokio::test]
async fn a_forged_record_gives_no_logo_without_a_certificate_for_the_domain() {
    let pinned = Authority::root("Cascadia Mark Root");
    let pinned_issuing = pinned.intermediate("Cascadia Mark Issuing");
    let forger = Authority::root("Northwind Mark Root");
    let logo = Some(format!("data:image/svg+xml;base64,{}", packed(b"<svg/>")));
    let self_made = forger.leaf(LeafSpec {
        logo: logo.clone(),
        ..LeafSpec::default()
    });
    let foreign = pinned_issuing.leaf(LeafSpec {
        names: vec!["northwind.example"],
        logo,
        ..LeafSpec::default()
    });
    for chain in [
        pem(&[&self_made, &forger.der]),
        pem(&[&foreign, &pinned_issuing.der]),
        b"<html></html>".to_vec(),
    ] {
        let scratch = Scratch::new();
        let web = FakeWeb::default().on(
            "https://forged.northwind.example/m.pem",
            Answer::Body(200, chain),
        );
        let found = sender_logo(LogoParams {
            resolver: &resolver(vec![server(Behaviour::Answers).await]),
            web: &web,
            domain: &Domain::parse("acme.example").unwrap(),
            roots: std::slice::from_ref(&pinned.der),
            cache_dir: scratch.path(),
            now_ms: NOW as i64 * 1000,
        })
        .await
        .unwrap();
        assert_eq!(found.logo, None);
        assert_eq!(web.asked(), ["https://forged.northwind.example/m.pem"]);
    }
}
