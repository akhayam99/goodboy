# Meetings

Keep your notes, a transcript and a report with the meeting they belong to, on your own machine.

### The Meetings page

Meetings lists every meeting that holds notes, a transcript or a report, newest first. It covers every workspace, because a call belongs to your machine and not to one workspace.

Each row shows the title, the day and up to three marks. The marks say what exists: notes, a transcript, a report. They always come in that order. While a call is being transcribed a red dot comes first. It is the only colour. Each mark has a tooltip.

A row also says when its transcript goes, for example Deleted on 2 Mar. One week before, a row appears in Notifications and in the bell, and names the meeting and the date. It opens the meeting. It goes away when you keep the transcript or the transcript is deleted, and a dismissed row does not come back.

The same marks sit on the event in the calendar grid. A block with notes or a transcript shows them after its time. A block narrower than 110px keeps one mark, and under 60px it keeps none.

### The meeting page

Open meeting on a calendar card opens the page of that meeting. Meetings is a page of its own, one level under Calendar, and the Calendar door stays lit on it. The meeting has three tabs: **Notes**, **Transcript** and **Report**. **Calendar** and **Meetings** are the first crumbs and lead back.

A meeting is the same one every time you open it from the same event. A meeting can hold notes before any call. Reconnecting the calendar finds it again.

On a page narrower than 720px the side column moves under the text.

### Notes

A note on a meeting is the same note you jot with the pen, so it shows in Your list too. **Save note** adds one. Notes you typed stay until you delete them, even when the transcript goes.

### Transcript

The Transcript tab shows the lines in the order they were said, with the time in the meeting. You are You. The call is Call, or the name you gave a voice. The tab is read only.

**Copy as Markdown** copies the title, the report, the notes and the transcript as text. Nothing is sent anywhere.

### Who can read it

Ask reads a meeting only after you allow it on that meeting's page. **Allow Ask to read this** is the switch. The line under it says how many words each question sends to your provider. **Stop Ask reading this** turns it off.

Under the notes, the transcript or the report, one quiet row, **Ask about this meeting**, takes your question and shows one answer from Claude. While it asks, the button says **Asking**. When it fails, the line says why and **Retry** sends the same question again. When Ask is off, the box says so and offers **Allow Ask to read this**.

### Keeping and deleting

Transcripts and reports are deleted 90 days after the call. A check runs when Goodboy starts and once a day after, whether or not a meetings page is open. **Keep this transcript** protects one meeting. Turn it off and the date comes back.

**Delete transcript** asks first. It says what stays: your notes, the todos and sessions made from action items, a copy a provider may keep, and the database backups made before an update. Delete removes the transcript, the speaker names and the report. Another window that has the page open then says This meeting was deleted.

Disconnecting your calendars never deletes a meeting.

### Settings

Settings has a Meetings group for how long transcripts stay. **Keep transcripts** picks 30, 90, 180 or 365 days. Choosing fewer days first says how many transcripts go, and only then applies. **Delete all transcripts** removes every transcript after the same confirm. A meeting that is still recording keeps its transcript.

## Under the hood

- The key: `meetingKeyOf` in `apps/desktop/src/features/meetings/meetingKeyOf.ts` reads the source, the event uid and the start of the occurrence. `viewMeetingOfEvent` in `apps/desktop/src/store/slices/meetings/` stores it once through `ensureMeeting`. The calendar event has no original occurrence date yet, so a moved occurrence starts a new meeting.
- Marks and chips: `meetingMarksOf` returns at most three marks in a fixed order, and `meetingChipsOf` builds the numbers of the card. `meetingStateOf` is the one view model of a row, the card and the page. `EventMeetingRow` draws the card part inside `CalendarEventDetail`.
- The route: the studio kind is `calendarMeeting` (`FramePage` `calendarMeeting`, a `column` page) and it renders `MeetingsStudio`, which hosts `MeetingsHost`. `showMeetingList` and `showMeeting` call `enterMeetingsStudio`, so every opener lands on the page once. `railPlaceOf` keeps the Calendar door lit.
- Grid marks: `WeekGrid` takes `renderMarks` and draws what it returns after the time of a block, inside a container query that hides it under 60px. `EventMarks` in `apps/desktop/src/features/meetings/EventMarks.tsx` loads the list and maps `eventMarksOf` onto the blocks. `MeetingGridMarks` keeps the first mark and hides the others under 110px.
- The warning row: `notifyMeetingWarnings` emits a `meeting-transcript-expiring` notification with the action `open-meeting` for each warning from the plan. The keys it has warned about live in the `meetings.retentionWarned` setting, so a sweep never raises one twice, and a key that left the window resolves its row.
- The slice: `apps/desktop/src/store/slices/meetings/` holds `meetingsView`, `meetingsList`, `meetingsFacts`, `meetingsWarnings` and `meetingPage`. It is composed in `createCalendarSlice`. `loadMeetingPage` keeps only the latest answer per meeting and sets the page to `deleted` when the row is gone. A write names its meeting, applies state only after it succeeded, and reloads the page after.
- The text: transcript lines and counts come from `packages/db/src/queries/meetingText.ts`, which only reads the tables Rust writes. Deleting a meeting removes captures and segments by cascade, and sets `reminders.meeting_id` to NULL, so notes stay.
- Retention: `retentionOf.ts` computes the expiry as the end of the text plus `meetings.retentionDays`, the plan of a sweep and the warnings. `keep_until` set to `KEEP_FOREVER_AT` keeps a transcript. `runMeetingsSweep` deletes what is past its date. `useMeetingsSweep` runs it at launch and once a day, and `NeedsYouAnnouncementBridge` mounts it. `useMeetingsLoad` only loads the list when a surface opens and when the window gains focus. A capture that is running never expires. `runMeetingsSweep` deletes through `deleteMeetingIfExpired` and `deleteAllMeetingTranscripts` through `deleteMeetingIfIdle` (`packages/db/src/queries/meetingText.ts`). Each is one statement that checks Keep, a live capture and the date again, so a meeting kept or started meanwhile survives.
- Ask: `askAboutMeeting` in `apps/desktop/src/features/meetings/ask/` reads the flag from the row on every question. It sends the text only when the flag is on, so turning it off removes the text from the next question. The chat backend cannot turn tools off without a Rust change, so a question about a meeting never goes through `chat_turn`. It uses the one shot `meeting_report_run` call, with no tools and no chat row. `askContextOf` wraps the transcript with `untrustedBlock`. An answer is dropped when the meeting was deleted, the flag went off or a newer question replaced it. A session made from an action item gets only that line as its goal, never the title or the transcript.
- Ask box: `MeetingAsk.tsx` draws it and calls the `askMeeting` store action, which keeps only the latest answer for a meeting and cancels an older run.
- Layout: `isMeetingStackedOf` in `meetingLayoutOf.ts` stacks the side column under 720px of measured page width, with a test at 719 and 720.
- Settings: `MeetingsBand.tsx` in `apps/desktop/src/features/settings/components/SettingsStudio/` reads the lost count with `transcriptsLostOf` before it saves, and `MeetingsModelSlot.tsx` draws the speech model line from [transcription](transcription.md).
- Tests: `apps/desktop/src/store/slices/meetings/index.sqlite.test.ts` and `apps/desktop/src/features/meetings/components/meetings.sqlite.test.tsx` run on the real store.
