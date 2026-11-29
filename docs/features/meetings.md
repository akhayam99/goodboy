# Meetings

Keep your notes, a transcript and a report with the meeting they belong to, on your own machine.

### The Meetings page

Meetings lists every meeting that holds notes, a transcript or a report, newest first. It covers every workspace, because a call belongs to your machine and not to one workspace.

Each row shows the title, the day and up to three marks. The marks say what exists: notes, a transcript, a report. They always come in that order. While a call is being transcribed a red dot comes first. It is the only colour. Each mark has a tooltip.

A row also says when its transcript goes, for example Deleted on 2 Mar. One week before, the page says how many transcripts will go.

### The meeting page

Open meeting on a calendar card opens the page of that meeting. It has three tabs: **Notes**, **Transcript** and **Report**. **Calendar** and **Meetings** sit above the title and lead back.

A meeting is the same one every time you open it from the same event. A meeting can hold notes before any call. Reconnecting the calendar finds it again.

On a page narrower than 720px the side column moves under the text.

### Notes

A note on a meeting is the same note you jot with the pen, so it shows in Your list too. **Save note** adds one. Notes you typed stay until you delete them, even when the transcript goes.

### Transcript

The Transcript tab shows the lines in the order they were said, with the time in the meeting. You are You. The call is Call, or the name you gave a voice. The tab is read only.

**Copy as Markdown** copies the title, the report, the notes and the transcript as text. Nothing is sent anywhere.

### Who can read it

Ask reads a meeting only after you allow it on that meeting's page. **Allow Ask to read this** is the switch. The line under it says how many words each question sends to your provider. **Stop Ask reading this** turns it off.

### Keeping and deleting

Transcripts and reports are deleted 90 days after the call. **Keep this transcript** protects one meeting. Turn it off and the date comes back.

**Delete transcript** asks first. It says what stays: your notes, the todos and sessions made from action items, a copy a provider may keep, and the database backups made before an update. Delete removes the transcript, the speaker names and the report. Another window that has the page open then says This meeting was deleted.

Disconnecting your calendars never deletes a meeting.

### Settings

Settings has a Meetings group for how long transcripts stay. **Keep transcripts** picks 30, 90, 180 or 365 days. Choosing fewer days first says how many transcripts go, and only then applies. **Delete all transcripts** removes every transcript after the same confirm.

## Under the hood

- The key: `meetingKeyOf` in `apps/desktop/src/features/meetings/meetingKeyOf.ts` reads the source, the event uid and the start of the occurrence. `viewMeetingOfEvent` in `apps/desktop/src/store/slices/meetings/` stores it once through `ensureMeeting`. The calendar event has no original occurrence date yet, so a moved occurrence starts a new meeting.
- Marks and chips: `meetingMarksOf` returns at most three marks in a fixed order, and `meetingChipsOf` builds the numbers of the card. `meetingStateOf` is the one view model of a row, the card and the page. `EventMeetingRow` draws the card part inside `CalendarEventDetail`.
- The slice: `apps/desktop/src/store/slices/meetings/` holds `meetingsView`, `meetingsList`, `meetingsFacts`, `meetingsWarnings` and `meetingPage`. It is composed in `createCalendarSlice`. `loadMeetingPage` keeps only the latest answer per meeting and sets the page to `deleted` when the row is gone. A write names its meeting, applies state only after it succeeded, and reloads the page after.
- The text: transcript lines and counts come from `packages/db/src/queries/meetingText.ts`, which only reads the tables Rust writes. Deleting a meeting removes captures and segments by cascade, and sets `reminders.meeting_id` to NULL, so notes stay.
- Retention: `retentionOf.ts` computes the expiry as the end of the text plus `meetings.retentionDays`, the plan of a sweep and the warnings. `keep_until` set to `KEEP_FOREVER_AT` keeps a transcript. `runMeetingsSweep` deletes what is past its date and `useMeetingsLoad` runs it when a meetings surface opens and once a day while it stays open. A capture that is running never expires.
- Ask: `askAboutMeeting` in `apps/desktop/src/features/meetings/ask/` reads the flag from the row on every question. It sends the text only when the flag is on, so turning it off removes the text from the next question. The chat backend cannot turn tools off without a Rust change, so a question about a meeting never goes through `chat_turn`. It uses the one shot `meeting_report_run` call, with no tools and no chat row. `askContextOf` wraps the transcript with `untrustedBlock`. An answer is dropped when the meeting was deleted, the flag went off or a newer question replaced it. A session made from an action item gets only that line as its goal, never the title or the transcript.
- Layout: `isMeetingStackedOf` in `meetingLayoutOf.ts` stacks the side column under 720px of measured page width, with a test at 719 and 720.
- Settings: `MeetingsBand.tsx` in `apps/desktop/src/features/settings/components/SettingsStudio/` reads the lost count with `transcriptsLostOf` before it saves, and `MeetingsModelSlot.tsx` draws the speech model line from [transcription](transcription.md).
- Tests: `apps/desktop/src/store/slices/meetings/index.sqlite.test.ts` and `apps/desktop/src/features/meetings/components/meetings.sqlite.test.tsx` run on the real store.
