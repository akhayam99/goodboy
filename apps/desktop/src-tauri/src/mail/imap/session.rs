use std::time::Duration;

use tokio::io::{AsyncRead, AsyncWrite, AsyncWriteExt};
use tokio::time::timeout;

use super::reader::{Buffer, Chunk, ReadError};
use super::value::{parse_values, Value};
use crate::mail::error::MailError;

const MAX_UNTAGGED: usize = 20_000;

pub(crate) enum Part<'a> {
    Text(&'a str),
    Literal(&'a [u8]),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Status {
    Ok,
    No,
    Bad,
}

pub(crate) struct Reply {
    pub status: Status,
    said: String,
    pub untagged: Vec<Vec<Chunk>>,
}

impl Reply {
    pub(crate) fn tokens(&self, keyword: &str) -> impl Iterator<Item = Vec<Value>> + '_ {
        let keyword = keyword.to_string();
        self.untagged
            .iter()
            .filter(move |response| {
                matches!(response.first(), Some(Chunk::Text(line)) if names(line, &keyword))
            })
            .filter_map(|response| parse_values(response))
    }
}

fn names(line: &[u8], keyword: &str) -> bool {
    line.split(|byte| *byte == b' ')
        .skip(1)
        .take(2)
        .any(|word| word.eq_ignore_ascii_case(keyword.as_bytes()))
}

fn word(line: &[u8], index: usize) -> &[u8] {
    line.split(|byte| *byte == b' ')
        .nth(index)
        .unwrap_or_default()
}

pub(crate) fn is_news(line: &[u8]) -> bool {
    let number = word(line, 1);
    let kind = word(line, 2);
    word(line, 0) == b"*"
        && !number.is_empty()
        && number.iter().all(u8::is_ascii_digit)
        && !kind.eq_ignore_ascii_case(b"FETCH")
        && !kind.eq_ignore_ascii_case(b"RECENT")
}

struct Ending {
    status: Status,
    said: String,
}

fn sign_in_refusal_of(said: &str, host: &str) -> MailError {
    let said = said.to_ascii_uppercase();
    let has = |words: &str| said.contains(words);
    if has("[CONTACTADMIN]") || has("DISABLED FOR YOUR DOMAIN") {
        return MailError::OrgRefused(host.to_string());
    }
    if has("NOT ENABLED FOR IMAP") {
        return MailError::ImapOff(host.to_string());
    }
    MailError::SignInRefused(host.to_string())
}

fn status_of(line: &[u8]) -> Option<Status> {
    match word(line, 1).to_ascii_uppercase().as_slice() {
        b"OK" => Some(Status::Ok),
        b"NO" => Some(Status::No),
        b"BAD" => Some(Status::Bad),
        _ => None,
    }
}

fn validity_of(untagged: &[Vec<Chunk>]) -> Option<u32> {
    untagged.iter().find_map(|response| {
        let Some(Chunk::Text(line)) = response.first() else {
            return None;
        };
        let line = String::from_utf8_lossy(line).to_ascii_uppercase();
        let (_, rest) = line.split_once("[UIDVALIDITY ")?;
        rest.split_once(']')?.0.parse().ok()
    })
}

pub(crate) struct Session<S> {
    stream: S,
    buffer: Buffer,
    tag: u32,
    host: String,
    step: Duration,
}

impl<S: AsyncRead + AsyncWrite + Unpin> Session<S> {
    pub(crate) async fn greet(stream: S, host: &str, step: Duration) -> Result<Self, MailError> {
        let mut session = Self {
            stream,
            buffer: Buffer::default(),
            tag: 0,
            host: host.to_string(),
            step,
        };
        let greeting = timeout(step, session.line())
            .await
            .map_err(|_| session.timed_out())??;
        if word(&greeting, 0) != b"*" || !word(&greeting, 1).eq_ignore_ascii_case(b"OK") {
            return Err(MailError::HostRefused(format!(
                "{host} did not welcome a mail client"
            )));
        }
        Ok(session)
    }

    pub(crate) fn host(&self) -> &str {
        &self.host
    }

    fn timed_out(&self) -> MailError {
        MailError::Timeout(self.host.clone())
    }

    fn broken(&self) -> MailError {
        MailError::Failed(format!(
            "{} sent an answer outside the mail protocol",
            self.host
        ))
    }

    fn read_error(&self, error: ReadError) -> MailError {
        match error {
            ReadError::Closed => MailError::Network(format!("{} closed the connection", self.host)),
            ReadError::TooBig => {
                MailError::Failed(format!("{} sent more than the read limit", self.host))
            }
        }
    }

    async fn line(&mut self) -> Result<Vec<u8>, MailError> {
        let found = self.buffer.line(&mut self.stream).await;
        found.map_err(|error| self.read_error(error))
    }

    async fn response(&mut self) -> Result<Vec<Chunk>, MailError> {
        let found = self.buffer.response(&mut self.stream).await;
        found.map_err(|error| self.read_error(error))
    }

    async fn write(&mut self, bytes: &[u8]) -> Result<(), MailError> {
        let lost = || MailError::Network(format!("{} closed the connection", self.host));
        self.stream.write_all(bytes).await.map_err(|_| lost())?;
        self.stream.flush().await.map_err(|_| lost())
    }

    async fn until(
        &mut self,
        tag: &str,
        untagged: &mut Vec<Vec<Chunk>>,
    ) -> Result<Option<Ending>, MailError> {
        loop {
            let response = self.response().await?;
            if response.is_empty() {
                continue;
            }
            let Some(Chunk::Text(line)) = response.first() else {
                return Err(self.broken());
            };
            if line.first() == Some(&b'+') {
                return Ok(None);
            }
            if word(line, 0) == b"*" {
                if untagged.len() >= MAX_UNTAGGED {
                    return Err(self.read_error(ReadError::TooBig));
                }
                untagged.push(response);
                continue;
            }
            if word(line, 0) != tag.as_bytes() {
                return Err(self.broken());
            }
            return match status_of(line) {
                Some(status) => Ok(Some(Ending {
                    status,
                    said: String::from_utf8_lossy(line).into_owned(),
                })),
                None => Err(self.broken()),
            };
        }
    }

    async fn exchange(&mut self, parts: &[Part<'_>]) -> Result<Reply, MailError> {
        self.tag += 1;
        let tag = format!("A{}", self.tag);
        let mut pending = format!("{tag} ").into_bytes();
        let mut untagged = Vec::new();
        for part in parts {
            match part {
                Part::Text(text) => pending.extend_from_slice(text.as_bytes()),
                Part::Literal(bytes) => {
                    pending.extend_from_slice(format!("{{{}}}\r\n", bytes.len()).as_bytes());
                    self.write(&pending).await?;
                    pending.clear();
                    if let Some(Ending { status, said }) = self.until(&tag, &mut untagged).await? {
                        return Ok(Reply {
                            status,
                            said,
                            untagged,
                        });
                    }
                    pending.extend_from_slice(bytes);
                }
            }
        }
        pending.extend_from_slice(b"\r\n");
        self.write(&pending).await?;
        let Some(Ending { status, said }) = self.until(&tag, &mut untagged).await? else {
            return Err(self.broken());
        };
        Ok(Reply {
            status,
            said,
            untagged,
        })
    }

    pub(crate) async fn command(&mut self, parts: &[Part<'_>]) -> Result<Reply, MailError> {
        let step = self.step;
        timeout(step, self.exchange(parts))
            .await
            .map_err(|_| self.timed_out())?
    }

    async fn tagged(
        &mut self,
        waiting: &mut Vec<String>,
        untagged: &mut Vec<Vec<Chunk>>,
    ) -> Result<Status, MailError> {
        let step = self.step;
        loop {
            let response = timeout(step, self.response())
                .await
                .map_err(|_| self.timed_out())??;
            if response.is_empty() {
                continue;
            }
            let Some(Chunk::Text(line)) = response.first() else {
                return Err(self.broken());
            };
            if word(line, 0) == b"*" {
                if untagged.len() >= MAX_UNTAGGED {
                    return Err(self.read_error(ReadError::TooBig));
                }
                untagged.push(response);
                continue;
            }
            let Some(at) = waiting
                .iter()
                .position(|tag| tag.as_bytes() == word(line, 0))
            else {
                return Err(self.broken());
            };
            let status = status_of(line).ok_or_else(|| self.broken())?;
            waiting.swap_remove(at);
            return Ok(status);
        }
    }

    pub(crate) async fn pipeline(&mut self, commands: &[String]) -> Result<Reply, MailError> {
        self.buffer.renew_allowance();
        let mut pending = Vec::new();
        let mut waiting = Vec::new();
        for command in commands {
            self.tag += 1;
            let tag = format!("A{}", self.tag);
            pending.extend_from_slice(format!("{tag} {command}\r\n").as_bytes());
            waiting.push(tag);
        }
        let step = self.step;
        timeout(step, self.write(&pending))
            .await
            .map_err(|_| self.timed_out())??;
        let mut untagged = Vec::new();
        let mut status = Status::Ok;
        while !waiting.is_empty() {
            let found = self.tagged(&mut waiting, &mut untagged).await?;
            if found != Status::Ok {
                status = found;
            }
        }
        Ok(Reply {
            status,
            said: String::new(),
            untagged,
        })
    }

    pub(crate) fn refused(&self) -> MailError {
        MailError::Failed(format!("{} refused a mail command", self.host))
    }

    pub(crate) async fn expect(&mut self, parts: &[Part<'_>]) -> Result<Reply, MailError> {
        let reply = self.command(parts).await?;
        if reply.status != Status::Ok {
            return Err(self.refused());
        }
        Ok(reply)
    }

    pub(crate) async fn capabilities(&mut self) -> Result<Vec<String>, MailError> {
        let reply = self.expect(&[Part::Text("CAPABILITY")]).await?;
        Ok(reply
            .tokens("CAPABILITY")
            .flat_map(|values| values.into_iter().skip(2))
            .filter_map(|value| value.atom().map(str::to_ascii_uppercase))
            .collect())
    }

    pub(crate) async fn login(&mut self, address: &str, password: &str) -> Result<(), MailError> {
        let is_forbidden = |text: &str| text.contains(['\r', '\n', '\0']);
        if is_forbidden(address) || is_forbidden(password) {
            return Err(MailError::Refused(
                "the address and the password take no line break".to_string(),
            ));
        }
        let capabilities = self.capabilities().await?;
        if capabilities.iter().any(|name| name == "LOGINDISABLED") {
            return Err(MailError::HostRefused(format!(
                "{} does not offer sign in with a password",
                self.host
            )));
        }
        let reply = self
            .command(&[
                Part::Text("LOGIN "),
                Part::Literal(address.as_bytes()),
                Part::Text(" "),
                Part::Literal(password.as_bytes()),
            ])
            .await?;
        if reply.status != Status::Ok {
            return Err(sign_in_refusal_of(&reply.said, &self.host));
        }
        Ok(())
    }

    pub(crate) async fn examine(&mut self, mailbox: &[u8]) -> Result<Option<u32>, MailError> {
        let reply = self
            .expect(&[Part::Text("EXAMINE "), Part::Literal(mailbox)])
            .await?;
        Ok(validity_of(&reply.untagged))
    }

    pub(crate) async fn noop(&mut self) -> Result<bool, MailError> {
        self.buffer.renew_allowance();
        let reply = self.expect(&[Part::Text("NOOP")]).await?;
        Ok(has_news(&reply.untagged))
    }

    pub(crate) async fn idle_start(&mut self) -> Result<bool, MailError> {
        self.buffer.renew_allowance();
        self.tag += 1;
        let command = format!("A{} IDLE\r\n", self.tag);
        let tag = format!("A{}", self.tag);
        let step = self.step;
        let mut untagged = Vec::new();
        let ending = timeout(step, async {
            self.write(command.as_bytes()).await?;
            self.until(&tag, &mut untagged).await
        })
        .await
        .map_err(|_| self.timed_out())??;
        if ending.is_some() {
            return Err(MailError::Failed(format!(
                "{} refused to wait for new mail",
                self.host
            )));
        }
        Ok(has_news(&untagged))
    }

    pub(crate) async fn idle_line(&mut self) -> Result<bool, MailError> {
        let line = self.line().await?;
        if word(&line, 1).eq_ignore_ascii_case(b"BYE") {
            return Err(self.read_error(ReadError::Closed));
        }
        Ok(is_news(&line))
    }

    pub(crate) async fn idle_done(&mut self) -> Result<bool, MailError> {
        let tag = format!("A{}", self.tag);
        let step = self.step;
        let mut untagged = Vec::new();
        let ending = timeout(step, async {
            self.write(b"DONE\r\n").await?;
            self.until(&tag, &mut untagged).await
        })
        .await
        .map_err(|_| self.timed_out())??;
        if ending.map(|ending| ending.status) != Some(Status::Ok) {
            return Err(self.broken());
        }
        Ok(has_news(&untagged))
    }
}

fn has_news(untagged: &[Vec<Chunk>]) -> bool {
    untagged
        .iter()
        .any(|response| matches!(response.first(), Some(Chunk::Text(line)) if is_news(line)))
}
