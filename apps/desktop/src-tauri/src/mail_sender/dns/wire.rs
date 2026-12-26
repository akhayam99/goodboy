const HEADER_LEN: usize = 12;
const TXT: u16 = 16;
const CNAME: u16 = 5;
const INTERNET: u16 = 1;
const IS_RESPONSE: u16 = 0x8000;
const OPCODE: u16 = 0x7800;
const IS_TRUNCATED: u16 = 0x0200;
const RECURSION_DESIRED: u16 = 0x0100;
const RESPONSE_CODE: u16 = 0x000f;
const NO_ERROR: u16 = 0;
const NO_SUCH_NAME: u16 = 3;
const MAX_NAME_LEN: usize = 255;
const MAX_LABEL_LEN: usize = 63;
const MAX_JUMPS: usize = 16;
const MAX_ANSWERS: u16 = 64;
const MAX_ALIASES: usize = 8;

type Name = Vec<Vec<u8>>;

#[derive(Debug, PartialEq, Eq)]
pub(super) enum Reply {
    Truncated,
    Texts(Vec<String>),
    Failed,
}

struct Record {
    owner: Name,
    data: Data,
}

enum Data {
    Text(String),
    Alias(Name),
}

pub(super) fn query(id: u16, name: &str) -> Option<Vec<u8>> {
    let mut packet = Vec::with_capacity(HEADER_LEN + name.len() + 6);
    for field in [id, RECURSION_DESIRED, 1, 0, 0, 0] {
        packet.extend(field.to_be_bytes());
    }
    let mut length = 1;
    for label in name.split('.') {
        length += label.len() + 1;
        if label.is_empty() || label.len() > MAX_LABEL_LEN || length > MAX_NAME_LEN {
            return None;
        }
        packet.push(u8::try_from(label.len()).ok()?);
        packet.extend(label.as_bytes());
    }
    packet.push(0);
    packet.extend(TXT.to_be_bytes());
    packet.extend(INTERNET.to_be_bytes());
    Some(packet)
}

pub(super) struct ReplyParams<'a> {
    pub packet: &'a [u8],
    pub id: u16,
    pub name: &'a str,
}

pub(super) fn reply_to(params: ReplyParams) -> Option<Reply> {
    let ReplyParams { packet, id, name } = params;
    let flags = number_at(packet, 2)?;
    if number_at(packet, 0)? != id || flags & IS_RESPONSE == 0 || flags & OPCODE != 0 {
        return None;
    }
    if number_at(packet, 4)? != 1 {
        return None;
    }
    let asked: Name = name
        .split('.')
        .map(|label| label.to_ascii_lowercase().into_bytes())
        .collect();
    let (echoed, end) = name_at(packet, HEADER_LEN)?;
    let kind = number_at(packet, end)?;
    let class = number_at(packet, end + 2)?;
    if echoed != asked || kind != TXT || class != INTERNET {
        return None;
    }
    if flags & IS_TRUNCATED != 0 {
        return Some(Reply::Truncated);
    }
    let code = flags & RESPONSE_CODE;
    if code == NO_SUCH_NAME {
        return Some(Reply::Texts(Vec::new()));
    }
    if code != NO_ERROR {
        return Some(Reply::Failed);
    }
    let texts = records_of(packet, end + 4).and_then(|records| texts_for(asked, &records));
    Some(texts.map_or(Reply::Failed, Reply::Texts))
}

fn number_at(packet: &[u8], offset: usize) -> Option<u16> {
    let bytes = packet.get(offset..offset.checked_add(2)?)?;
    Some(u16::from_be_bytes([bytes[0], bytes[1]]))
}

fn name_at(packet: &[u8], offset: usize) -> Option<(Name, usize)> {
    let mut labels = Vec::new();
    let mut at = offset;
    let mut after = None;
    let mut jumps = 0;
    let mut length = 1;
    loop {
        let size = usize::from(*packet.get(at)?);
        if size == 0 {
            return Some((labels, after.unwrap_or(at + 1)));
        }
        if size & 0xc0 == 0xc0 {
            let target = usize::from(number_at(packet, at)? & 0x3fff);
            jumps += 1;
            if target >= at || jumps > MAX_JUMPS {
                return None;
            }
            after = after.or(Some(at + 2));
            at = target;
            continue;
        }
        length += size + 1;
        if size > MAX_LABEL_LEN || length > MAX_NAME_LEN {
            return None;
        }
        labels.push(packet.get(at + 1..at + 1 + size)?.to_ascii_lowercase());
        at += 1 + size;
    }
}

fn records_of(packet: &[u8], offset: usize) -> Option<Vec<Record>> {
    let count = number_at(packet, 6)?;
    if count > MAX_ANSWERS {
        return None;
    }
    let mut records = Vec::new();
    let mut at = offset;
    for _ in 0..count {
        let (owner, end) = name_at(packet, at)?;
        let kind = number_at(packet, end)?;
        let class = number_at(packet, end + 2)?;
        let size = usize::from(number_at(packet, end + 8)?);
        let start = end + 10;
        let data = packet.get(start..start + size)?;
        at = start + size;
        if class != INTERNET {
            continue;
        }
        if kind == TXT {
            records.push(Record {
                owner,
                data: Data::Text(text_of(data)?),
            });
            continue;
        }
        if kind == CNAME {
            let (target, used) = name_at(packet, start)?;
            if used > at {
                return None;
            }
            records.push(Record {
                owner,
                data: Data::Alias(target),
            });
        }
    }
    Some(records)
}

fn text_of(data: &[u8]) -> Option<String> {
    let mut bytes = Vec::with_capacity(data.len());
    let mut rest = data;
    while let Some((&size, tail)) = rest.split_first() {
        let size = usize::from(size);
        bytes.extend_from_slice(tail.get(..size)?);
        rest = &tail[size..];
    }
    Some(String::from_utf8_lossy(&bytes).into_owned())
}

fn texts_for(asked: Name, records: &[Record]) -> Option<Vec<String>> {
    let mut current = asked;
    for _ in 0..=MAX_ALIASES {
        let owned = || records.iter().filter(|record| record.owner == current);
        let texts: Vec<String> = owned()
            .filter_map(|record| match &record.data {
                Data::Text(text) => Some(text.clone()),
                Data::Alias(_) => None,
            })
            .collect();
        if !texts.is_empty() {
            return Some(texts);
        }
        let target = owned().find_map(|record| match &record.data {
            Data::Alias(target) => Some(target.clone()),
            Data::Text(_) => None,
        });
        let Some(target) = target else {
            return Some(Vec::new());
        };
        current = target;
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::mail_sender::tests::dns_packet::Packet;

    const NAME: &str = "default._bimi.acme.example";

    fn read(packet: &[u8]) -> Option<Reply> {
        reply_to(ReplyParams {
            packet,
            id: 7,
            name: NAME,
        })
    }

    fn texts(values: &[&str]) -> Option<Reply> {
        Some(Reply::Texts(
            values.iter().map(|value| value.to_string()).collect(),
        ))
    }

    #[test]
    fn a_query_asks_one_text_question() {
        let packet = query(7, NAME).unwrap();
        assert_eq!(&packet[..6], [0, 7, 1, 0, 0, 1]);
        assert_eq!(&packet[packet.len() - 4..], [0, 16, 0, 1]);
        assert!(query(7, &format!("{}.example", "a".repeat(64))).is_none());
        assert!(query(7, &"a.".repeat(140)).is_none());
        assert!(query(7, "a..example").is_none());
    }

    #[test]
    fn split_strings_are_joined_and_aliases_are_followed() {
        let split = Packet::answering(7, NAME).text(NAME, &["v=BIMI1; a=https://acme.exa", "mple"]);
        assert_eq!(
            read(&split.bytes()),
            texts(&["v=BIMI1; a=https://acme.example"])
        );
        let aliased = Packet::answering(7, NAME)
            .alias(NAME, "Bimi.Northwind.example")
            .alias("bimi.northwind.example", "deep.northwind.example")
            .text("deep.northwind.example", &["v=BIMI1;"]);
        assert_eq!(read(&aliased.bytes()), texts(&["v=BIMI1;"]));
    }

    #[test]
    fn a_missing_name_and_an_empty_answer_are_nothing() {
        assert_eq!(
            read(&Packet::answering(7, NAME).code(3).bytes()),
            texts(&[])
        );
        assert_eq!(read(&Packet::answering(7, NAME).bytes()), texts(&[]));
        let other = Packet::answering(7, NAME).text("other.example", &["v=BIMI1;"]);
        assert_eq!(read(&other.bytes()), texts(&[]));
    }

    #[test]
    fn a_server_failure_and_a_truncated_answer_are_told_apart() {
        let failed = Packet::answering(7, NAME).code(2);
        assert_eq!(read(&failed.bytes()), Some(Reply::Failed));
        let cut = Packet::answering(7, NAME).truncated();
        assert_eq!(read(&cut.bytes()), Some(Reply::Truncated));
    }

    #[test]
    fn another_id_another_question_and_a_query_are_not_replies() {
        assert_eq!(read(&Packet::answering(8, NAME).bytes()), None);
        let elsewhere = Packet::answering(7, "default._bimi.northwind.example");
        assert_eq!(read(&elsewhere.bytes()), None);
        assert_eq!(read(&query(7, NAME).unwrap()), None);
    }

    #[test]
    fn hostile_packets_never_panic_or_loop() {
        let loops = [
            Packet::answering(7, NAME).raw_answers(1, &[0xc0, 0xff]),
            Packet::answering(7, NAME).raw_answers(u16::MAX, &[]),
            Packet::answering(7, NAME).raw_answers(40, &[0]),
            Packet::answering(7, NAME).alias(NAME, NAME),
        ];
        for packet in loops {
            assert_eq!(read(&packet.bytes()), Some(Reply::Failed));
        }
        let start = Packet::answering(7, NAME).bytes().len() as u8;
        let itself = Packet::answering(7, NAME).raw_answers(1, &[0xc0, start]);
        assert_eq!(read(&itself.bytes()), Some(Reply::Failed));
        let good = Packet::answering(7, NAME).text(NAME, &["v=BIMI1;"]).bytes();
        for end in 0..good.len() {
            let _ = read(&good[..end]);
        }
        for index in 0..good.len() {
            for value in [0x00, 0x3f, 0xc0, 0xff] {
                let mut damaged = good.clone();
                damaged[index] = value;
                let _ = read(&damaged);
            }
        }
    }
}
