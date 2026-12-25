use std::collections::HashSet;

use tokio::io::{AsyncRead, AsyncWrite};

use super::session::{Part, Session};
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

pub(crate) async fn fetch<S: AsyncRead + AsyncWrite + Unpin>(
    session: &mut Session<S>,
    uids: &[u32],
    items: &str,
) -> Result<Vec<Fetched>, MailError> {
    if uids.is_empty() {
        return Ok(Vec::new());
    }
    let set: Vec<String> = uids.iter().map(u32::to_string).collect();
    let command = format!("UID FETCH {} ({items})", set.join(","));
    let reply = session.expect(&[Part::Text(&command)]).await?;
    let mut waiting: HashSet<u32> = uids.iter().copied().collect();
    Ok(reply
        .tokens("FETCH")
        .filter_map(|values| fetched_of(&values))
        .filter(|found| found.structure.is_some() || !found.sections.is_empty())
        .filter(|found| waiting.remove(&found.uid))
        .collect())
}

pub(crate) async fn search_since<S: AsyncRead + AsyncWrite + Unpin>(
    session: &mut Session<S>,
    date: &str,
    limit: usize,
) -> Result<Vec<u32>, MailError> {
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
    Ok(uids.split_off(older))
}
