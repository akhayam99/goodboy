# Calendar sources

> **Read this when** you change where calendar events come from: the calendars
> on the Mac, a calendar link, the reads and their cache. **Not for** what the
> Calendar page shows, see [features/calendar.md](../features/calendar.md).

`src-tauri/src/calendar/` reads events and never writes one. Each source sits
behind the `CalendarSource` trait.

- **`eventkit`** reads the calendars already on the Mac. Its native calls live
  in `platform/event_kit.rs`, behind the `EventStore` trait, so tests use a
  fake and never prompt. Only `calendar_request_access` may show the macOS
  prompt.
- **`ics`** reads a calendar link over https with the shared client and the
  same-origin redirect policy, then parses it in house: VTIMEZONE offsets,
  RRULE with COUNT, UNTIL and EXDATE, moved occurrences. The link lives in the
  Keychain under `goodboy.calendar.ics.<id>`, and one link stays in memory for
  15 minutes.

A listing returns what every healthy source read, plus one failure row per
source that did not, deduped by uid and start. So one broken link never hides
the other calendars.

The list of hosts a call link may open has one owner, `calendar/links.rs`.
