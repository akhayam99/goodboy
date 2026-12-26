pub(crate) mod lines;
mod rrule;
mod time;
mod work;

use std::collections::{HashMap, HashSet};

use chrono::{Days, NaiveDateTime};

use self::lines::{parse_components, Component, Property};
use self::rrule::{expand, parse_rule, Expansion};
use self::time::{parse_duration_secs, parse_stamp, parse_stamps, Stamp, Zones};
use self::work::Work;
use super::error::CalendarError;
use super::event::{CalendarEvent, EventStatus, Guest, GuestStatus};
use super::links::call_link_of;

const MAX_EVENTS: usize = 50_000;
const MAX_TEXT_CHARS: usize = 1_000;
const EVENT_COST: usize = 20;
const CONFERENCE_FIELDS: [&str; 3] = [
    "CONFERENCE",
    "X-GOOGLE-CONFERENCE",
    "X-MICROSOFT-SKYPETEAMSMEETINGURL",
];

pub(crate) struct ParsedCalendar {
    pub name: Option<String>,
    events: Vec<Component>,
    zones: Zones,
}

fn too_large() -> CalendarError {
    CalendarError::Parse("this calendar is too large to read".to_string())
}

fn clipped(text: String) -> String {
    match text.char_indices().nth(MAX_TEXT_CHARS) {
        Some((end, _)) => text[..end].to_string(),
        None => text,
    }
}

pub(crate) fn parse_calendar(text: &str) -> Result<ParsedCalendar, CalendarError> {
    let calendar = parse_components(text)
        .into_iter()
        .find(|root| root.name == "VCALENDAR")
        .ok_or_else(|| CalendarError::Parse("the link did not return a calendar".to_string()))?;
    let name = calendar.text("X-WR-CALNAME").map(clipped);
    let zones = Zones::from_calendar(&calendar);
    let events: Vec<Component> = calendar
        .children
        .into_iter()
        .filter(|child| child.name == "VEVENT")
        .collect();
    if events.len() > MAX_EVENTS {
        return Err(too_large());
    }
    Ok(ParsedCalendar {
        name,
        events,
        zones,
    })
}

pub(crate) struct Window<'a> {
    pub source_id: &'a str,
    pub calendar_id: &'a str,
    pub from_ms: i64,
    pub to_ms: i64,
}

fn status_of(event: &Component) -> EventStatus {
    match event
        .text("STATUS")
        .map(|status| status.to_ascii_uppercase())
        .as_deref()
    {
        Some("CANCELLED") => EventStatus::Cancelled,
        Some("TENTATIVE") => EventStatus::Tentative,
        _ => EventStatus::Confirmed,
    }
}

fn guest_status_of(attendee: &Property) -> GuestStatus {
    match attendee
        .param("PARTSTAT")
        .map(|status| status.to_ascii_uppercase())
        .as_deref()
    {
        Some("ACCEPTED") => GuestStatus::Accepted,
        Some("DECLINED") => GuestStatus::Declined,
        Some("TENTATIVE") => GuestStatus::Tentative,
        _ => GuestStatus::Pending,
    }
}

fn is_chair(attendee: &Property, organizer: Option<&str>) -> bool {
    let has_chair_role = attendee
        .param("ROLE")
        .is_some_and(|role| role.eq_ignore_ascii_case("CHAIR"));
    let is_organizer_address =
        organizer.is_some_and(|address| address.eq_ignore_ascii_case(attendee.value.trim()));
    has_chair_role || is_organizer_address
}

fn attendees_of(event: &Component) -> Vec<Guest> {
    let mut seen = HashSet::new();
    let organizer = event
        .first("ORGANIZER")
        .map(|property| property.value.trim());
    event
        .all("ATTENDEE")
        .filter_map(|attendee| {
            let name = clipped(attendee.param("CN")?.trim().to_string());
            if name.is_empty() || !seen.insert(name.clone()) {
                return None;
            }
            Some(Guest {
                name,
                status: guest_status_of(attendee),
                is_organizer: is_chair(attendee, organizer),
                is_you: false,
            })
        })
        .collect()
}

struct Timing {
    start: Stamp,
    duration_ms: i64,
    days: u64,
}

struct Reading<'a> {
    calendar: &'a ParsedCalendar,
    window: &'a Window<'a>,
    work: Work,
}

fn details_of(event: &Component, timing: &Timing, window: &Window, uid: &str) -> CalendarEvent {
    let location = event.text("LOCATION");
    let description = event.text("DESCRIPTION");
    let url = event.text("URL");
    let conference: Vec<String> = CONFERENCE_FIELDS
        .iter()
        .filter_map(|field| event.text(field))
        .collect();
    let conference: Vec<&str> = conference.iter().map(String::as_str).collect();
    let link_text = [description.as_deref(), url.as_deref()]
        .into_iter()
        .flatten()
        .collect::<Vec<_>>()
        .join("\n");
    let call = call_link_of(&conference, location.as_deref(), Some(link_text.as_str()));
    CalendarEvent {
        id: String::new(),
        source_id: window.source_id.to_string(),
        calendar_id: window.calendar_id.to_string(),
        uid: uid.to_string(),
        title: clipped(event.text("SUMMARY").unwrap_or_default()),
        start: 0,
        end: 0,
        is_all_day: timing.start.is_date,
        location: location.map(clipped),
        is_call_link_trusted: call.as_ref().is_some_and(|call| call.is_trusted),
        call_link: call.map(|call| call.url),
        attendees: attendees_of(event),
        status: status_of(event),
        is_busy_only: false,
    }
}

impl Reading<'_> {
    fn instant(&self, local: NaiveDateTime, stamp: &Stamp) -> i64 {
        let zones = &self.calendar.zones;
        if !self.work.spend(zones.cost_of(&stamp.zone)) {
            return 0;
        }
        zones.instant_ms(local, &stamp.zone)
    }

    fn timing_of(&self, event: &Component) -> Option<Timing> {
        let start = parse_stamp(event.first("DTSTART")?)?;
        let end = event.first("DTEND").and_then(parse_stamp);
        let duration = event
            .first("DURATION")
            .and_then(|property| parse_duration_secs(&property.value));
        if start.is_date {
            let days = match (&end, duration) {
                (Some(end), _) => (end.local.date() - start.local.date()).num_days(),
                (None, Some(seconds)) => seconds / 86_400,
                (None, None) => 1,
            };
            return Some(Timing {
                start,
                duration_ms: 0,
                days: u64::try_from(days.max(1)).unwrap_or(1),
            });
        }
        let start_ms = self.instant(start.local, &start);
        let duration_ms = match (&end, duration) {
            (Some(end), _) => self.instant(end.local, end) - start_ms,
            (None, Some(seconds)) => seconds * 1_000,
            (None, None) => 0,
        };
        Some(Timing {
            start,
            duration_ms: duration_ms.max(0),
            days: 0,
        })
    }

    fn end_of(&self, timing: &Timing, local: NaiveDateTime, at: i64) -> i64 {
        if !timing.start.is_date {
            return at + timing.duration_ms;
        }
        let end = local
            .checked_add_days(Days::new(timing.days))
            .unwrap_or(local);
        self.instant(end, &timing.start)
    }

    fn excluded_of(&self, event: &Component) -> HashSet<i64> {
        event
            .all("EXDATE")
            .flat_map(parse_stamps)
            .map(|stamp| self.instant(stamp.local, &stamp))
            .collect()
    }

    fn occurrences(&self, event: &Component, timing: &Timing) -> Vec<(NaiveDateTime, i64)> {
        let instant = |local: NaiveDateTime| self.instant(local, &timing.start);
        let span = match timing.start.is_date {
            true => i64::try_from(timing.days).unwrap_or(1) * 86_400_000,
            false => timing.duration_ms,
        };
        let Some(rule) = event
            .first("RRULE")
            .filter(|_| event.first("RECURRENCE-ID").is_none())
            .and_then(|rule| parse_rule(&rule.value))
        else {
            let at = instant(timing.start.local);
            return vec![(timing.start.local, at)];
        };
        expand(&Expansion {
            rule: &rule,
            start: timing.start.local,
            duration_ms: span,
            from_ms: self.window.from_ms,
            to_ms: self.window.to_ms,
            instant: &instant,
            work: &self.work,
        })
    }

    fn visible_end(&self, timing: &Timing, local: NaiveDateTime, at: i64) -> Option<i64> {
        let end = self.end_of(timing, local, at).max(at);
        let is_visible =
            at < self.window.to_ms && (end > self.window.from_ms || at >= self.window.from_ms);
        is_visible.then_some(end)
    }

    fn uid_of(&self, event: &Component, index: usize) -> String {
        event.text("UID").map_or_else(
            || format!("{}:no-uid:{index}", self.window.calendar_id),
            clipped,
        )
    }

    fn moved_occurrences(&self) -> HashMap<String, HashSet<i64>> {
        let mut moved: HashMap<String, HashSet<i64>> = HashMap::new();
        for (index, event) in self.calendar.events.iter().enumerate() {
            let Some(stamp) = event.first("RECURRENCE-ID").and_then(parse_stamp) else {
                continue;
            };
            moved
                .entry(self.uid_of(event, index))
                .or_default()
                .insert(self.instant(stamp.local, &stamp));
        }
        moved
    }

    fn read_event(
        &self,
        event: &Component,
        uid: &str,
        moved: Option<&HashSet<i64>>,
    ) -> Vec<CalendarEvent> {
        let Some(timing) = self.timing_of(event) else {
            return Vec::new();
        };
        let skipped = match event.first("RECURRENCE-ID") {
            Some(_) => HashSet::new(),
            None => self.excluded_of(event),
        };
        let moved = moved.filter(|_| event.first("RECURRENCE-ID").is_none());
        let visible: Vec<(i64, i64)> = self
            .occurrences(event, &timing)
            .into_iter()
            .filter(|(_, at)| !skipped.contains(at) && !moved.is_some_and(|set| set.contains(at)))
            .filter_map(|(local, at)| Some((at, self.visible_end(&timing, local, at)?)))
            .collect();
        if visible.is_empty() {
            return Vec::new();
        }
        let details = details_of(event, &timing, self.window, uid);
        let cost = EVENT_COST + details.attendees.len();
        visible
            .into_iter()
            .take_while(|_| self.work.spend(cost))
            .map(|(at, end)| CalendarEvent {
                id: format!("{}:{uid}:{at}", self.window.source_id),
                start: at,
                end,
                ..details.clone()
            })
            .collect()
    }
}

impl ParsedCalendar {
    pub(crate) fn events(&self, window: &Window) -> Result<Vec<CalendarEvent>, CalendarError> {
        let reading = Reading {
            calendar: self,
            window,
            work: Work::full(),
        };
        let moved = reading.moved_occurrences();
        let mut found = Vec::new();
        for (index, event) in self.events.iter().enumerate() {
            let uid = reading.uid_of(event, index);
            found.extend(reading.read_event(event, &uid, moved.get(&uid)));
            if reading.work.is_spent() {
                return Err(too_large());
            }
        }
        found.sort_by_key(|event| (event.start, event.end));
        Ok(found)
    }
}

#[cfg(test)]
mod tests;
