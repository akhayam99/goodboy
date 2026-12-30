use super::time::{floating_ms, parse_local};
use super::*;
use crate::util::test_time::at_most;

const ZONE: &str = "BEGIN:VTIMEZONE\r\nTZID:Europe/Rome\r\nBEGIN:DAYLIGHT\r\nTZOFFSETFROM:+0100\r\nTZOFFSETTO:+0200\r\nDTSTART:19700329T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU\r\nEND:DAYLIGHT\r\nBEGIN:STANDARD\r\nTZOFFSETFROM:+0200\r\nTZOFFSETTO:+0100\r\nDTSTART:19701025T030000\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU\r\nEND:STANDARD\r\nEND:VTIMEZONE\r\n";

fn calendar(events: &str) -> String {
    format!("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nX-WR-CALNAME:Northwind team\r\n{ZONE}{events}END:VCALENDAR\r\n")
}

fn utc_ms(text: &str) -> i64 {
    parse_local(text).unwrap().0.and_utc().timestamp_millis()
}

fn local_ms(text: &str) -> i64 {
    floating_ms(parse_local(text).unwrap().0)
}

fn window(from: &str, to: &str) -> (i64, i64) {
    (utc_ms(from), utc_ms(to))
}

fn read(text: &str, from: &str, to: &str) -> Vec<CalendarEvent> {
    try_read(text, from, to).unwrap()
}

fn try_read(text: &str, from: &str, to: &str) -> Result<Vec<CalendarEvent>, CalendarError> {
    let (from_ms, to_ms) = window(from, to);
    parse_calendar(text)?.events(&Window {
        source_id: "src-ics",
        calendar_id: "cal-ics",
        from_ms,
        to_ms,
    })
}

#[test]
fn the_calendar_name_comes_from_the_feed() {
    assert_eq!(
        parse_calendar(&calendar("")).unwrap().name.as_deref(),
        Some("Northwind team")
    );
}

#[test]
fn a_page_that_is_not_a_calendar_is_a_parse_error() {
    let Err(error) = parse_calendar("<html>sign in</html>") else {
        panic!("html is not a calendar");
    };
    assert!(matches!(error, CalendarError::Parse(_)));
}

#[test]
fn an_event_with_a_tzid_lands_on_its_utc_instant() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:plan@northwind\r\nSUMMARY:Northwind planning\r\nDTSTART;TZID=Europe/Rome:20261127T100000\r\nDTEND;TZID=Europe/Rome:20261127T110000\r\nEND:VEVENT\r\n"),
        "20261127T000000",
        "20261128T000000",
    );
    assert_eq!(events.len(), 1);
    assert_eq!(events[0].start, utc_ms("20261127T090000"));
    assert_eq!(events[0].end, utc_ms("20261127T100000"));
    assert_eq!(events[0].title, "Northwind planning");
    assert_eq!(
        events[0].id,
        format!("src-ics:plan@northwind:{}", utc_ms("20261127T090000"))
    );
    assert!(!events[0].is_all_day);
}

#[test]
fn a_utc_event_and_a_duration_event_read_right() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:sync@acme\r\nSUMMARY:Acme sync\r\nDTSTART:20261127T140000Z\r\nDURATION:PT45M\r\nEND:VEVENT\r\n"),
        "20261127T000000",
        "20261128T000000",
    );
    assert_eq!(events[0].start, utc_ms("20261127T140000"));
    assert_eq!(events[0].end, utc_ms("20261127T144500"));
}

#[test]
fn an_all_day_event_spans_its_local_days() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:offsite@harborline\r\nSUMMARY:Harborline offsite\r\nDTSTART;VALUE=DATE:20261127\r\nDTEND;VALUE=DATE:20261129\r\nEND:VEVENT\r\n"),
        "20261120T000000",
        "20261205T000000",
    );
    assert!(events[0].is_all_day);
    assert_eq!(events[0].start, local_ms("20261127T000000"));
    assert_eq!(events[0].end, local_ms("20261129T000000"));
}

#[test]
fn a_weekly_series_drops_its_exdate_and_keeps_the_rest() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:standup@ledger-core\r\nSUMMARY:ledger-core standup\r\nDTSTART;TZID=Europe/Rome:20261102T093000\r\nDTEND;TZID=Europe/Rome:20261102T094500\r\nRRULE:FREQ=WEEKLY;BYDAY=MO,TH;UNTIL=20261130T225959Z\r\nEXDATE;TZID=Europe/Rome:20261112T093000,20261119T093000\r\nEND:VEVENT\r\n"),
        "20261101T000000",
        "20261231T000000",
    );
    let starts: Vec<i64> = events.iter().map(|event| event.start).collect();
    assert_eq!(
        starts,
        vec![
            utc_ms("20261102T083000"),
            utc_ms("20261105T083000"),
            utc_ms("20261109T083000"),
            utc_ms("20261116T083000"),
            utc_ms("20261123T083000"),
            utc_ms("20261126T083000"),
            utc_ms("20261130T083000"),
        ]
    );
    assert!(events
        .iter()
        .all(|event| event.uid == "standup@ledger-core"));
    assert_eq!(events[0].end - events[0].start, 15 * 60_000);
}

#[test]
fn a_series_across_the_clock_change_keeps_its_local_hour() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:review@payments-api\r\nSUMMARY:payments-api review\r\nDTSTART;TZID=Europe/Rome:20261022T100000\r\nDTEND;TZID=Europe/Rome:20261022T110000\r\nRRULE:FREQ=WEEKLY;COUNT=2\r\nEND:VEVENT\r\n"),
        "20261001T000000",
        "20261231T000000",
    );
    assert_eq!(events[0].start, utc_ms("20261022T080000"));
    assert_eq!(events[1].start, utc_ms("20261029T090000"));
}

#[test]
fn a_cancelled_event_and_a_cancelled_occurrence_are_kept_as_cancelled() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:gone@acme\r\nSUMMARY:Acme gone\r\nSTATUS:CANCELLED\r\nDTSTART:20261127T080000Z\r\nDTEND:20261127T090000Z\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:daily@notify-relay\r\nSUMMARY:notify-relay daily\r\nDTSTART:20261126T070000Z\r\nDTEND:20261126T071500Z\r\nRRULE:FREQ=DAILY;COUNT=3\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:daily@notify-relay\r\nRECURRENCE-ID:20261127T070000Z\r\nSTATUS:CANCELLED\r\nSUMMARY:notify-relay daily\r\nDTSTART:20261127T070000Z\r\nDTEND:20261127T071500Z\r\nEND:VEVENT\r\n"),
        "20261126T000000",
        "20261130T000000",
    );
    let seen: Vec<(i64, EventStatus)> = events
        .iter()
        .map(|event| (event.start, event.status))
        .collect();
    assert_eq!(
        seen,
        vec![
            (utc_ms("20261126T070000"), EventStatus::Confirmed),
            (utc_ms("20261127T070000"), EventStatus::Cancelled),
            (utc_ms("20261127T080000"), EventStatus::Cancelled),
            (utc_ms("20261128T070000"), EventStatus::Confirmed),
        ]
    );
}

#[test]
fn a_moved_occurrence_replaces_the_one_it_moved() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:one@cascadia\r\nSUMMARY:Cascadia one on one\r\nDTSTART:20261126T150000Z\r\nDTEND:20261126T153000Z\r\nRRULE:FREQ=DAILY;COUNT=2\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:one@cascadia\r\nRECURRENCE-ID:20261127T150000Z\r\nSUMMARY:Cascadia one on one, moved\r\nDTSTART:20261127T170000Z\r\nDTEND:20261127T173000Z\r\nEND:VEVENT\r\n"),
        "20261126T000000",
        "20261130T000000",
    );
    let seen: Vec<(i64, &str)> = events
        .iter()
        .map(|event| (event.start, event.title.as_str()))
        .collect();
    assert_eq!(
        seen,
        vec![
            (utc_ms("20261126T150000"), "Cascadia one on one"),
            (utc_ms("20261127T170000"), "Cascadia one on one, moved"),
        ]
    );
}

#[test]
fn tentative_status_attendee_names_and_the_conference_link_are_read() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:demo@harborline\r\nSUMMARY:Harborline demo\r\nSTATUS:TENTATIVE\r\nDTSTART:20261127T100000Z\r\nDTEND:20261127T103000Z\r\nLOCATION:Room Acme\\, floor 2\r\nX-GOOGLE-CONFERENCE:https://meet.google.com/abc-defg-hij\r\nDESCRIPTION:Notes at https://wiki.harborline.example/demo\r\nATTENDEE;CN=Ana Acme;PARTSTAT=ACCEPTED:mailto:ana@acme.example\r\nATTENDEE;CN=\"Bo Northwind\":mailto:bo@northwind.example\r\nATTENDEE:mailto:nobody@cascadia.example\r\nATTENDEE;CN=Ana Acme:mailto:ana@acme.example\r\nEND:VEVENT\r\n"),
        "20261127T000000",
        "20261128T000000",
    );
    let event = &events[0];
    assert_eq!(event.status, EventStatus::Tentative);
    assert_eq!(event.location.as_deref(), Some("Room Acme, floor 2"));
    assert_eq!(
        event.call_link.as_deref(),
        Some("https://meet.google.com/abc-defg-hij")
    );
    assert!(event.is_call_link_trusted);
    assert_eq!(
        event.attendees,
        vec![
            Guest {
                name: "Ana Acme".to_string(),
                status: GuestStatus::Accepted,
                is_organizer: false,
                is_you: false,
            },
            Guest {
                name: "Bo Northwind".to_string(),
                status: GuestStatus::Pending,
                is_organizer: false,
                is_you: false,
            },
        ]
    );
    assert!(!event.is_busy_only);
}

#[test]
fn guests_carry_their_reply_and_the_organizer() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:plan@harborline\r\nSUMMARY:Harborline plan\r\nDTSTART:20261127T100000Z\r\nDTEND:20261127T103000Z\r\nORGANIZER;CN=Mara Cascadia:mailto:mara@cascadia.example\r\nATTENDEE;CN=Mara Cascadia;PARTSTAT=ACCEPTED:mailto:mara@cascadia.example\r\nATTENDEE;CN=Teo Acme;PARTSTAT=declined;ROLE=REQ-PARTICIPANT:mailto:teo@acme.example\r\nATTENDEE;CN=Ines Northwind;PARTSTAT=TENTATIVE;ROLE=CHAIR:mailto:ines@northwind.example\r\nATTENDEE;CN=Dov Acme;PARTSTAT=NEEDS-ACTION:mailto:dov@acme.example\r\nEND:VEVENT\r\n"),
        "20261127T000000",
        "20261128T000000",
    );
    let guests = &events[0].attendees;
    let statuses: Vec<_> = guests.iter().map(|guest| guest.status).collect();
    assert_eq!(
        statuses,
        vec![
            GuestStatus::Accepted,
            GuestStatus::Declined,
            GuestStatus::Tentative,
            GuestStatus::Pending,
        ]
    );
    let organizers: Vec<_> = guests.iter().map(|guest| guest.is_organizer).collect();
    assert_eq!(organizers, vec![true, false, true, false]);
    assert!(guests.iter().all(|guest| !guest.is_you));
}

#[test]
fn a_known_host_in_the_description_becomes_the_call_link() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:zoom@acme\r\nSUMMARY:Acme call\r\nDTSTART:20261127T100000Z\r\nDTEND:20261127T103000Z\r\nDESCRIPTION:Join here: https://acme.zoom.us/j/123?pwd=x\\nthanks\r\nEND:VEVENT\r\n"),
        "20261127T000000",
        "20261128T000000",
    );
    assert_eq!(
        events[0].call_link.as_deref(),
        Some("https://acme.zoom.us/j/123?pwd=x")
    );
}

#[test]
fn events_outside_the_window_are_left_out() {
    let events = read(
        &calendar("BEGIN:VEVENT\r\nUID:early@acme\r\nDTSTART:20261126T100000Z\r\nDTEND:20261126T110000Z\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:late@acme\r\nDTSTART:20261128T000000Z\r\nDTEND:20261128T010000Z\r\nEND:VEVENT\r\n"),
        "20261127T000000",
        "20261128T000000",
    );
    assert!(events.is_empty());
}

fn series(index: usize, rule: &str) -> String {
    format!("BEGIN:VEVENT\r\nUID:s{index}@cascadia\r\nDTSTART:19000101T090000Z\r\nRRULE:{rule}\r\nEND:VEVENT\r\n")
}

#[test]
fn a_feed_made_to_keep_the_reader_busy_is_refused_in_time() {
    let zone = |count: usize| {
        let part = "BEGIN:STANDARD\r\nTZOFFSETFROM:+0200\r\nTZOFFSETTO:+0100\r\nDTSTART:19701025T030000\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU\r\nEND:STANDARD\r\n";
        format!(
            "BEGIN:VTIMEZONE\r\nTZID:Cascadia/Long\r\n{}END:VTIMEZONE\r\n",
            part.repeat(count)
        )
    };
    let never = |count: usize| -> String {
        (0..count)
            .map(|index| series(index, "FREQ=MONTHLY;INTERVAL=1;COUNT=9999;BYMONTHDAY=0"))
            .collect()
    };
    let empty_weeks: String = (0..2_000)
        .map(|index| {
            format!("BEGIN:VEVENT\r\nUID:e{index}@cascadia\r\nDTSTART:20260230T090000Z\r\nEND:VEVENT\r\n")
                + &series(index, "FREQ=DAILY;COUNT=60000")
        })
        .collect();
    let long_zone = zone(5_000)
        + &"BEGIN:VEVENT\r\nDTSTART;TZID=Cascadia/Long:20261127T100000\r\nEND:VEVENT\r\n"
            .repeat(5_000);
    let many_guests = format!(
        "BEGIN:VEVENT\r\nUID:all@cascadia\r\nDTSTART:20261101T090000Z\r\nDURATION:P400D\r\nRRULE:FREQ=DAILY\r\n{}END:VEVENT\r\n",
        (0..20_000)
            .map(|index| format!("ATTENDEE;CN=Guest {index}:mailto:g{index}@acme.example\r\n"))
            .collect::<String>()
    );
    for (name, events) in [
        ("long series", never(2_000) + &empty_weeks),
        ("long zone", long_zone),
        ("guests on every day", many_guests),
        (
            "too many events",
            "BEGIN:VEVENT\r\nEND:VEVENT\r\n".repeat(MAX_EVENTS + 1),
        ),
    ] {
        let began = std::time::Instant::now();
        let error = try_read(&calendar(&events), "20261127T000000", "20261227T000000")
            .expect_err(name)
            .to_string();
        assert_eq!(error, "this calendar is too large to read", "{name}");
        assert!(
            began.elapsed() < at_most(std::time::Duration::from_secs(20)),
            "{name}: {:?}",
            began.elapsed()
        );
    }
}

#[test]
fn a_large_real_calendar_is_read_whole() {
    let events: String = (0..3_000)
        .map(|index| {
            format!("BEGIN:VEVENT\r\nUID:w{index}@northwind\r\nDTSTART;TZID=Europe/Rome:20200106T093000\r\nDTEND;TZID=Europe/Rome:20200106T094500\r\nRRULE:FREQ=WEEKLY;BYDAY=MO,TH\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:o{index}@northwind\r\nDTSTART:20240115T100000Z\r\nDTEND:20240115T103000Z\r\nEND:VEVENT\r\n")
        })
        .collect();
    let found = read(&calendar(&events), "20261123T000000", "20261130T000000");
    assert_eq!(found.len(), 6_000);
}

#[test]
fn long_text_is_clipped_at_a_whole_letter() {
    let long = "é".repeat(5_000);
    let found = read(
        &calendar(&format!("BEGIN:VEVENT\r\nUID:long@acme\r\nSUMMARY:{long}\r\nLOCATION:{long}\r\nDESCRIPTION:{}\r\nDTSTART:20261127T100000Z\r\nATTENDEE;CN={long}:mailto:ana@acme.example\r\nEND:VEVENT\r\n", "https://".repeat(200_000))),
        "20261127T000000",
        "20261128T000000",
    );
    let event = &found[0];
    assert_eq!(event.title.chars().count(), MAX_TEXT_CHARS);
    assert_eq!(
        event.location.as_deref().map(|text| text.chars().count()),
        Some(MAX_TEXT_CHARS)
    );
    assert_eq!(event.attendees[0].name.chars().count(), MAX_TEXT_CHARS);
    assert_eq!(event.call_link, None);
}
