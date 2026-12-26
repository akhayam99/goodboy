use crate::calendar::ics::lines::{parse_line, unfold};

const MAX_UID_CHARS: usize = 500;
const MAX_DEPTH: usize = 8;

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "UPPERCASE")]
pub(crate) enum InviteMethod {
    Request,
    Reply,
    Cancel,
}

#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize)]
pub(crate) struct MailInvite {
    pub uid: String,
    pub method: InviteMethod,
}

pub(crate) fn method_of(value: &str) -> Option<InviteMethod> {
    match value.trim().to_ascii_uppercase().as_str() {
        "REQUEST" => Some(InviteMethod::Request),
        "REPLY" => Some(InviteMethod::Reply),
        "CANCEL" => Some(InviteMethod::Cancel),
        _ => None,
    }
}

pub(crate) fn invite_of(text: &str, declared: Option<InviteMethod>) -> Option<MailInvite> {
    let mut open: Vec<String> = Vec::new();
    let mut method = None;
    let mut uid = None;
    for line in unfold(text) {
        let Some(property) = parse_line(&line) else {
            continue;
        };
        let value = property.value.trim();
        match property.name.as_str() {
            "BEGIN" if open.len() < MAX_DEPTH => open.push(value.to_ascii_uppercase()),
            "END" => {
                open.pop();
            }
            "METHOD" => method = method.or_else(|| method_of(value)),
            "UID" if uid.is_none() && open.last().is_some_and(|name| name == "VEVENT") => {
                uid = Some(value.chars().take(MAX_UID_CHARS).collect::<String>());
            }
            _ => {}
        }
    }
    let uid = uid.filter(|uid| !uid.is_empty())?;
    Some(MailInvite {
        uid,
        method: method.or(declared)?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_method_and_the_event_uid_are_read_even_from_a_cut_file() {
        let found = invite_of(
            "BEGIN:VCALENDAR\r\nMETHOD:REQUEST\r\nBEGIN:VTIMEZONE\r\nUID:zone\r\nEND:VTIMEZONE\r\nBEGIN:VEVENT\r\nUID:plan-\r\n 2026@acme.example\r\nSUMMARY:Piano",
            None,
        );
        assert_eq!(
            found,
            Some(MailInvite {
                uid: "plan-2026@acme.example".to_string(),
                method: InviteMethod::Request,
            })
        );
    }

    #[test]
    fn no_method_or_no_uid_is_no_invite() {
        let event = "BEGIN:VEVENT\nUID:a\nEND:VEVENT\n";
        assert_eq!(invite_of(event, None), None);
        assert_eq!(
            invite_of(event, method_of("cancel")).map(|invite| invite.method),
            Some(InviteMethod::Cancel)
        );
        assert_eq!(invite_of("METHOD:REPLY\n", None), None);
        assert_eq!(method_of("PUBLISH"), None);
    }
}
