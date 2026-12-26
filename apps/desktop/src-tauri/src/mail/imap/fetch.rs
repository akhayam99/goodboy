use std::collections::HashSet;

use tokio::io::{AsyncRead, AsyncWrite};

use super::session::{Part, Session, Status};
use super::value::Value;
use crate::mail::error::MailError;

#[derive(Debug, Clone, Default)]
pub(crate) struct Fetched {
    pub uid: u32,
    pub internal_date: Option<String>,
    pub sections: Vec<(String, Vec<u8>)>,
    pub structure: Option<Value>,
}

impl Fetched {
    pub(crate) fn section(&self, name: &str) -> Option<&[u8]> {
        let wanted = format!("BODY[{}]", name.to_ascii_uppercase());
        self.sections
            .iter()
            .find(|(key, _)| key.starts_with(&wanted))
            .map(|(_, bytes)| bytes.as_slice())
    }
}

fn fetched_of(values: &[Value]) -> Option<Fetched> {
    let items = values.get(3)?.list()?;
    let mut found = Fetched::default();
    for pair in items.as_chunks::<2>().0 {
        let Some(key) = pair[0].atom().map(str::to_ascii_uppercase) else {
            continue;
        };
        match key.as_str() {
            "UID" => found.uid = u32::try_from(pair[1].number()?).ok()?,
            "INTERNALDATE" => found.internal_date = pair[1].string(),
            "BODYSTRUCTURE" => found.structure = Some(pair[1].clone()),
            body if body.starts_with("BODY[") => {
                let bytes = pair[1].bytes().unwrap_or_default().to_vec();
                found.sections.push((key, bytes));
            }
            _ => {}
        }
    }
    (found.uid > 0).then_some(found)
}

pub(crate) struct Ask {
    pub uids: Vec<u32>,
    pub items: String,
}

pub(crate) struct Answer {
    pub found: Vec<Fetched>,
    pub is_refused: bool,
}

pub(crate) async fn fetch_all<S: AsyncRead + AsyncWrite + Unpin>(
    session: &mut Session<S>,
    asks: &[Ask],
) -> Result<Answer, MailError> {
    let mut waiting: HashSet<u32> = HashSet::new();
    let mut commands = Vec::new();
    for ask in asks.iter().filter(|ask| !ask.uids.is_empty()) {
        let set: Vec<String> = ask.uids.iter().map(u32::to_string).collect();
        commands.push(format!("UID FETCH {} ({})", set.join(","), ask.items));
        waiting.extend(ask.uids.iter().copied());
    }
    if commands.is_empty() {
        return Ok(Answer {
            found: Vec::new(),
            is_refused: false,
        });
    }
    let reply = session.pipeline(&commands).await?;
    let found = reply
        .tokens("FETCH")
        .filter_map(|values| fetched_of(&values))
        .filter(|found| found.structure.is_some() || !found.sections.is_empty())
        .filter(|found| waiting.remove(&found.uid))
        .collect();
    Ok(Answer {
        found,
        is_refused: reply.status != Status::Ok,
    })
}

pub(crate) async fn fetch<S: AsyncRead + AsyncWrite + Unpin>(
    session: &mut Session<S>,
    uids: &[u32],
    items: &str,
) -> Result<Vec<Fetched>, MailError> {
    let ask = Ask {
        uids: uids.to_vec(),
        items: items.to_string(),
    };
    let answer = fetch_all(session, &[ask]).await?;
    if answer.is_refused {
        return Err(session.refused());
    }
    Ok(answer.found)
}

pub(crate) struct Search {
    pub uids: Vec<u32>,
    pub is_cut: bool,
}

pub(crate) async fn search_since<S: AsyncRead + AsyncWrite + Unpin>(
    session: &mut Session<S>,
    date: &str,
    limit: usize,
) -> Result<Search, MailError> {
    let command = format!("UID SEARCH SINCE {date}");
    let reply = session.expect(&[Part::Text(&command)]).await?;
    let mut uids: Vec<u32> = reply
        .untagged
        .iter()
        .filter_map(|response| match response.first() {
            Some(super::reader::Chunk::Text(line)) => Some(String::from_utf8_lossy(line)),
            _ => None,
        })
        .filter(|line| {
            line.get(..8)
                .is_some_and(|head| head.eq_ignore_ascii_case("* SEARCH"))
        })
        .flat_map(|line| {
            line.split_ascii_whitespace()
                .skip(2)
                .filter_map(|word| word.parse::<u32>().ok())
                .filter(|uid| *uid > 0)
                .collect::<Vec<_>>()
        })
        .collect();
    uids.sort_unstable();
    uids.dedup();
    let older = uids.len().saturating_sub(limit);
    Ok(Search {
        uids: uids.split_off(older),
        is_cut: older > 0,
    })
}
