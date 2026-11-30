use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum EventStatus {
    Confirmed,
    Tentative,
    Cancelled,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum GuestStatus {
    Accepted,
    Declined,
    Tentative,
    Pending,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Guest {
    pub name: String,
    pub status: GuestStatus,
    pub is_organizer: bool,
    pub is_you: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct GuestPhoto {
    pub name: String,
    pub photo: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct GuestPhotosRequest {
    pub source_id: String,
    pub event_id: String,
    pub start: i64,
    pub end: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct CalendarEvent {
    pub id: String,
    pub source_id: String,
    pub calendar_id: String,
    pub uid: String,
    pub title: String,
    pub start: i64,
    pub end: i64,
    pub is_all_day: bool,
    pub location: Option<String>,
    pub call_link: Option<String>,
    pub is_call_link_trusted: bool,
    pub attendees: Vec<Guest>,
    pub status: EventStatus,
    pub is_busy_only: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct CalendarInfo {
    pub id: String,
    pub source_id: String,
    pub title: String,
    pub account: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum SourceKind {
    Eventkit,
    Ics,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SourceRef {
    pub id: String,
    pub kind: SourceKind,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SourceFailure {
    pub source_id: String,
    pub kind: String,
    pub message: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Listing<T> {
    pub items: Vec<T>,
    pub failed_sources: Vec<SourceFailure>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum AccessState {
    NotDetermined,
    Denied,
    Granted,
    Restricted,
    Unsupported,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct IcsLink {
    pub id: String,
    pub label: String,
    pub host: String,
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::util::wire_shape::assert_wire_roundtrip;
    use serde_json::json;

    #[test]
    fn an_event_crosses_the_wire_in_camel_case() {
        assert_wire_roundtrip::<CalendarEvent>(json!({
            "id": "src-1:standup@northwind:1795000000000",
            "sourceId": "src-1",
            "calendarId": "cal-1",
            "uid": "standup@northwind",
            "title": "Northwind standup",
            "start": 1_795_000_000_000_i64,
            "end": 1_795_000_900_000_i64,
            "isAllDay": false,
            "location": "Room Cascadia",
            "callLink": "https://meet.google.com/abc-defg-hij",
            "isCallLinkTrusted": true,
            "attendees": [
                { "name": "Ana Acme", "status": "accepted", "isOrganizer": true, "isYou": false },
                { "name": "Bo Northwind", "status": "declined", "isOrganizer": false, "isYou": true }
            ],
            "status": "tentative",
            "isBusyOnly": false
        }));
    }

    #[test]
    fn a_calendar_a_source_and_a_listing_cross_the_wire_in_camel_case() {
        assert_wire_roundtrip::<CalendarInfo>(json!({
            "id": "cal-1",
            "sourceId": "src-1",
            "title": "Harborline",
            "account": null
        }));
        assert_wire_roundtrip::<SourceRef>(json!({ "id": "src-1", "kind": "eventkit" }));
        assert_wire_roundtrip::<SourceRef>(json!({ "id": "src-2", "kind": "ics" }));
        assert_wire_roundtrip::<Listing<CalendarInfo>>(json!({
            "items": [],
            "failedSources": [{ "sourceId": "src-2", "kind": "fetch", "message": "down" }]
        }));
        assert_wire_roundtrip::<IcsLink>(json!({
            "id": "0123456789abcdef0123456789abcdef",
            "label": "Northwind",
            "host": "calendar.northwind.example"
        }));
    }

    #[test]
    fn a_guest_a_photo_and_a_photo_request_cross_the_wire_in_camel_case() {
        assert_wire_roundtrip::<Guest>(json!({
            "name": "Ana Acme",
            "status": "pending",
            "isOrganizer": false,
            "isYou": false
        }));
        assert_wire_roundtrip::<GuestPhoto>(json!({
            "name": "Ana Acme",
            "photo": "data:image/jpeg;base64,AAAA"
        }));
        assert_wire_roundtrip::<GuestPhotosRequest>(json!({
            "sourceId": "src-1",
            "eventId": "src-1:abc:1795000000000",
            "start": 1_795_000_000_000_i64,
            "end": 1_795_000_900_000_i64
        }));
    }

    #[test]
    fn the_guest_statuses_are_kebab_case_words() {
        for (status, word) in [
            (GuestStatus::Accepted, "accepted"),
            (GuestStatus::Declined, "declined"),
            (GuestStatus::Tentative, "tentative"),
            (GuestStatus::Pending, "pending"),
        ] {
            assert_eq!(serde_json::to_value(status).unwrap(), json!(word));
        }
    }

    #[test]
    fn the_access_states_are_kebab_case_words() {
        for (state, word) in [
            (AccessState::NotDetermined, "not-determined"),
            (AccessState::Denied, "denied"),
            (AccessState::Granted, "granted"),
            (AccessState::Restricted, "restricted"),
            (AccessState::Unsupported, "unsupported"),
        ] {
            assert_eq!(serde_json::to_value(state).unwrap(), json!(word));
        }
    }
}
