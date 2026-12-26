use std::sync::Mutex;

use crate::mail_sender::dns::{Lookup, Resolve};
use crate::mail_sender::failure::SenderFailure;
use crate::mail_sender::web::{Reply, Request, Web};
use crate::remote_image::Deadline;

#[derive(Clone)]
pub(super) enum Answer {
    Body(u16, Vec<u8>),
    Redirect(String),
    TooBig,
    Offline,
    Unsupported,
}

#[derive(Default)]
pub(super) struct FakeWeb {
    routes: Vec<(String, Answer)>,
    asked: Mutex<Vec<String>>,
}

impl FakeWeb {
    pub(super) fn on(mut self, address: &str, answer: Answer) -> Self {
        self.routes.push((address.to_string(), answer));
        self
    }

    pub(super) fn txt(self, domain: &str, texts: &[&str]) -> Self {
        let body = texts.join("\n").into_bytes();
        self.on(&dns_question(domain), Answer::Body(200, body))
    }

    fn answer_to(&self, asked: &str) -> Option<Answer> {
        self.asked.lock().unwrap().push(asked.to_string());
        self.routes
            .iter()
            .find(|(route, _)| route == asked)
            .map(|(_, answer)| answer.clone())
    }

    pub(super) fn asked(&self) -> Vec<String> {
        self.asked.lock().unwrap().clone()
    }
}

pub(super) fn dns_question(domain: &str) -> String {
    format!("TXT default._bimi.{domain}")
}

fn offline() -> SenderFailure {
    SenderFailure::Network("offline".to_string())
}

impl Resolve for FakeWeb {
    async fn txt(&self, name: &str, _deadline: Deadline) -> Result<Lookup, SenderFailure> {
        match self.answer_to(&format!("TXT {name}")) {
            None => Ok(Lookup::Texts(Vec::new())),
            Some(Answer::Body(_, body)) => Ok(Lookup::Texts(
                String::from_utf8_lossy(&body)
                    .lines()
                    .map(str::to_string)
                    .collect(),
            )),
            Some(Answer::Unsupported) => Ok(Lookup::Unsupported),
            Some(_) => Err(offline()),
        }
    }
}

impl Web for FakeWeb {
    async fn get(&self, request: Request) -> Result<Reply, SenderFailure> {
        let answer = self
            .answer_to(request.url.as_ref())
            .unwrap_or_else(|| Answer::Body(404, Vec::new()));
        let reply = |status, location, body| Reply {
            status,
            location,
            body,
        };
        match answer {
            Answer::Body(status, body) => Ok(reply(status, None, Some(body))),
            Answer::Redirect(to) => Ok(reply(302, Some(to), Some(Vec::new()))),
            Answer::TooBig => Ok(reply(200, None, None)),
            Answer::Offline | Answer::Unsupported => Err(offline()),
        }
    }
}
