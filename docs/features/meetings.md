# Meetings

Keep your notes, a transcript and a report with the meeting they belong to, on your own machine.

Recording a transcript works on a Mac.

### The Meetings page

Meetings lists every meeting that holds notes, a transcript or a report, newest first. It covers every workspace, because a call belongs to your machine.

Each row shows the title, the day and up to three marks. The marks say what exists: notes, a transcript, a report. They always come in that order. While Goodboy transcribes a call, a red dot comes first, and it is the only colour. Each mark has a tooltip. Right click a row for **Open meeting** and **Copy name**; copy and delete live on the meeting page.

The same marks sit on the event in the calendar grid. A block with notes or a transcript shows them after its time. A block under 60px keeps none.

### The meeting page

Open meeting in a calendar event drawer swaps the drawer for the meeting, and the week stays beside it. The drawer has three tabs: **Report**, **Notes** with their count, and **Transcript**. The full page keeps **Notes** and **Transcript** on the left and the **Report** in a rail on the right. Under 960px the report goes above the transcript. **Back to event** returns to the event. Open meeting on the call chip or on the Now chip in the top bar lands on the calendar with the meeting open.

The expand icon opens the meeting as a page of its own, one level under Calendar. Calendar stays highlighted while you're on it. The back button reads **Back to Meetings** and goes to the list.

A meeting is the same one every time you open it from the same event. A meeting can hold notes before any call. Reconnecting the calendar finds it again.

A status row sits under the title of the drawer and in the head of the page. It follows the call from before it starts until the text is saved, then it goes. Each of its moments is one line with at most three buttons, and its main button is the one filled button of the drawer:

- Before the call, it says Not transcribing and shows **Join call** and **Start transcribing**.
- With no call link in the event, it shows **Start transcribing** only.
- When the mic is off or denied, it shows the reason, **Open System Settings** and **Retry**.
- While live, it shows the time, **Pause** and **Stop**.
- While paused, it shows **Continue** and **Stop**.
- When you left the call, the transcript pauses and the bar offers **Keep going** or **Stop**.
- While stopping, it shows a dot until the text is saved.
- Once the text is saved, the row goes and the Report offers **Write report**.

With no transcript, the Report tab says Nothing to report on until a call is transcribed, and the Transcript tab says No transcript yet.

Capture starts only when you ask: **Start transcribing** in the meeting, or **Transcribe call** in the call chip. The first time ever, the chip shows the message for the others before it starts. While another meeting is transcribed, Start stays off. **Copy meeting**, **Merge into another meeting** and **Delete transcript** sit in the ⋯ menu in the head of the meeting, between Open the page and Close. The call chip mirrors the same controls while Goodboy is not in front. The event drawer and the line above the calendar keep **Join call** and offer **Start transcribing** while the meeting is on.

### Notes

A note on a meeting is the same note you jot with the pen, so it shows in your notes too. **Save note** shows only once you type, and ⌘Enter saves too. With no note yet, nothing fills the tab. Notes you typed stay until you delete them, even when the transcript goes.

### Transcript

The Transcript tab starts with a find field that keeps only the lines that match, in every call. It shows the lines in the order they were said, with the time in the meeting. A speaker is written once for a run of lines, and rows far from the screen are drawn only when you scroll to them. You are labelled You, and the call is Call, or the name you gave a voice. You can name a voice on its first line.

You can take a line out. Point at a line, or reach it with the keyboard, and **Remove line** shows at its right. One press removes it and a notice offers **Undo**. Undo puts the line back in its place, under the same voice. Right click a line for the same action. When its speaker said several lines in a row, the menu also has **Remove these lines**.

Find, the minutes, **Copy meeting** and the next report read the transcript without the line. A report already written keeps its text. While the meeting is still transcribed, the action is off and says Stop the transcript first.

When one meeting holds more than one recording, each recording gets its time range. The time between two is written as a gap, such as 4m with no recording.

Leave a call outside the calendar, such as a Discord call, and join the same app within five minutes: Goodboy keeps writing into the same meeting. The lines carry on after the gap. A calendar event always keeps its one meeting.

After a longer gap, or from another app, the new call stays a separate meeting. If the same app ended within the hour before it, the drawer of the newer call asks **Same call as 12:05? Merge**. **Merge** joins it to the earlier one, **Keep separate** drops the question. **Merge into another meeting** in the ⋯ menu moves a transcript into any other heard meeting. Both ways end in a notice with **Undo**.

A merge keeps both time ranges and the gap. A voice that two calls call by different names stays two voices. A meeting that is still recording can't be merged. The notes and todos of the joined call move to the earlier one, and Undo gives them back. The emptied call is removed, unless it has a report or a note.

### Copy and delete

**Copy meeting** copies the title, the report, the notes and the transcript as text. Nothing is sent anywhere.

A transcript stays until you delete it. **Delete transcript** is only in the ⋯ menu of the meeting, in the drawer or the page. The call chip never deletes.

Delete works at once and shows an **Undo** for 30 seconds. It removes the transcript, the speaker names and the report. **Undo** brings all of it back, with the notes linked again. After 30 seconds, or when you quit the app, the delete is final, and the page says so. **Delete all transcripts** in Settings also ends any Undo still waiting.

The line beside Undo says what stays, and the page keeps saying it after Undo is gone. Your notes stay. So do the todos and sessions made from action items. A provider may keep a copy, and the database backups made before an update may hold the text.

A meeting that is still being transcribed can't be deleted. The menu shows Delete transcript off and says Stop the transcript first. Another window that has the page open says This meeting was deleted, with no Undo. **Show meetings** on that line opens the list of meetings from the page, and the drawer on Meetings from the calendar.

Disconnecting your calendars never deletes a meeting.

### Settings

Settings has a Meetings group for the call prompt, the speech model, the transcription language and your transcripts. [The call chip](calendar.md#the-call-chip) and [transcription](transcription.md) describe the first three. The last row counts the transcripts and their minutes, or says there are none yet. **Delete all** removes every transcript after a confirm that names what stays. It has no Undo. A meeting that is still recording keeps its transcript.

## Under the hood

- Rejoin and merge: `findRejoinMeeting` (called by `ensureMeetingOfCall`) picks the earlier call through `rejoinMeetingOf`, limits in `rejoinLimits.ts`, the app read from the ad hoc uid by `callFamilyOf`. `mergeSuggestionOf` feeds the notice of `MeetingMerge` and `mergeTargetsOf` feeds the menu. `mergeCallMeetings` and `undoMergeCallMeetings` (`features/meetings/merge/`) call the Rust commands `meeting_recorder_move_captures` and `meeting_recorder_undo_move`. Then they carry the speaker names (`carrySpeakerNames`) and move the reminder links (`moveMeetingReminders`, put back by `restoreMeetingReminders`). Last they set the span of the target and remove the emptied call (`removeEmptySource`). `deleteMeetingIfNoCapture` is one statement that checks captures, reports and reminders.
- Merge failure and undo: a failure after the move undoes the move, the links and the added speaker names (`rollbackMerge`). The receipt keeps `isMoveUndone`. A retry then finishes the remaining steps. On undo, `undo_move` also shifts back a capture recorded into the target after the merge. `capture_move.rs` is the one primitive that moves captures: one transaction, offsets rebased to the earliest start, colliding speaker keys renamed, and a receipt for the undo. Tested in `capture_move/tests.rs`, `MeetingMerge.sqlite.test.tsx` and `adhocMeeting.sqlite.test.tsx`.
- The key: `meetingKeyOf` in `apps/desktop/src/features/meetings/meetingKeyOf.ts` reads the source, the event uid and the start of the occurrence. `ensureEventMeeting` in `apps/desktop/src/store/slices/meetings/` stores it once through `ensureMeeting`. The calendar event has no original occurrence date yet, so a moved occurrence starts a new meeting.
- Marks and chips: `meetingMarksOf` returns at most three marks in a fixed order, and `meetingChipsOf` builds the numbers of the card. `meetingStateOf` is the one view model of a row, the card and the page. `EventMeetingRow` draws the card part inside `CalendarEventDetail`.
- The route: the studio kind is `calendarMeeting`, a `column` page that renders `MeetingsStudio`, which hosts `MeetingsHost`. Its `meetingId` is `null` for the list. A saved place without it reads as the list. `showMeetingList` and `showMeeting` call `enterMeetingsStudio`, so every opener lands on the page once. History keeps one entry per meeting, and `MeetingsHost` follows the id after Back. `railPlaceOf` keeps the Calendar door lit.
- The drawer: the kind `calendar-meeting` carries `{ meetingId, fromEventId }` ([drawer-kinds.md](../navigation/drawer-kinds.md#calendar-drawers)). `MeetingDrawer` and `MeetingPage` share `useMeetingDetail` and `MeetingPanel`, which lays out `MeetingTabs` in the drawer, and the notes, the transcript and `ReportRail` on the page, and holds the merge notice, `MeetingMerge`. `openEventMeeting` opens it only while the event drawer still shows that event. `openChipMeeting` opens it on the calendar, for the call chip and for `NowChip`. `MeetingDeleted` opens the meetings list on the full page and the `calendar-notes` drawer on Meetings elsewhere. `isMeetingOpen` and the calendar panel read the calendar drawer in `drawer` or `drawerBack` through `calendarEntryOf`.
- Grid marks: `WeekGrid` takes `renderMarks` and draws what it returns after the time of a block, inside a container query that hides it under 60px. `EventMarks` in `apps/desktop/src/features/meetings/EventMarks.tsx` loads the list and maps `eventMarksOf` onto the blocks. `MeetingGridMarks` keeps the first mark and hides the others under 110px.
- The slice: `apps/desktop/src/store/slices/meetings/` holds `meetingsView`, `meetingsList`, `meetingsFacts`, `meetingPage` and `meetingUndos`. It is composed in `createCalendarSlice`. `loadMeetingPage` keeps only the latest answer per meeting and sets the page to `deleted` when the row is gone. It drops an answer for a meeting no longer open in the page or the drawer (`isMeetingOpen`). A write names its meeting, applies state only after it succeeded, and reloads the page after.
- The text: transcript lines and counts come from `packages/db/src/queries/meetingText.ts`, which only reads the tables Rust writes. Deleting a meeting removes captures and segments by cascade, and sets `reminders.meeting_id` to NULL, so notes stay.
- The bar: `MeetingLiveBar.tsx` fills the `toolbar` slot of `PaneShell` and sits under the title in `MeetingDrawer`, and draws nothing for the `saved` moment. `useMeetingBar` reads the recorder snapshot of this meeting, `meetingMomentOf` picks one of the eight moments and `meetingBarOf` returns its text and buttons. Pause, Resume, Keep going and Stop go through `calendar_chip_act`, like the chip. Start calls `startMeetingTranscript`, which shares `transcribableStatusOf` and `startCapture` with the chip. `useMeetingCall` reads the call link of the event from the calendar. The top bar holds no transcript buttons: `NowChip` shows the dot and the time.
- The actions: `MeetingActions.tsx` draws the ⋯ menu from the `meeting` kind (`actions/kinds/meeting.ts`). Copy meeting copies the text. Merge into another meeting lists `mergeTargetsOf` as choices and runs `runMerge`. Delete transcript is blocked with `MEETING_STOP_FIRST_LINE` while it transcribes. It sits in the `actions` slot of `PaneShell` and in the `menu` slot of `DrawerFrame`. `deleteAllMeetingTranscripts` removes every idle one through `purgeMeetingTranscripts` (`packages/db/src/queries/meetingText.ts`), one transaction that checks for a live capture again and moves the purge mark in `settings`. The Undo copies of this window are dropped only after it succeeded.
- Delete: `deleteMeetingWithUndo` calls `deleteMeetingWithSnapshot` (`packages/db/src/queries/meetingSnapshot.ts`). It is one transaction. It reads the meeting, `meeting_captures`, `meeting_segments`, `meeting_speakers`, `meeting_reports` and the ids of the reminders linked to it. Then it deletes the meeting only if no capture is live.
- Undo: the rows are kept in `meetingUndos`, in memory, one entry per meeting, dropped after 30 seconds. `MeetingDeleted` shows `deletedLineOf` and Undo. `restoreMeeting` calls `restoreMeetingSnapshot`, one transaction. It refuses when a meeting for the same call exists. It also refuses when the purge mark moved since the delete, so no window brings text back after Delete all transcripts. It inserts the rows back and links the reminders that are still unlinked through `reminders.meeting_id`.
- Settings: `MeetingsBand/index.tsx` in `apps/desktop/src/features/settings/components/SettingsStudio/` holds four rows. `MeetingsTranscriptsRow.tsx` beside it counts transcripts from `meetingsFacts` and minutes from `meetingsList`, and holds Delete all transcripts. `ModelSettingsRow` draws the speech model from [transcription](transcription.md).
- Tests: `apps/desktop/src/store/slices/meetings/index.sqlite.test.ts`, `apps/desktop/src/features/meetings/components/meetings.sqlite.test.tsx` and `MeetingDrawer.sqlite.test.tsx` beside it run on the real store.
- The transcript: `transcriptFindOf` filters lines by text or speaker and `transcriptTurnsOf` joins a run of the same speaker. `TranscriptTurn` carries `content-visibility: auto`, so no list library is added.
- Remove line: `TranscriptLine` draws the button in a `row-actions` cell and opens the `transcriptLine` kind (`apps/desktop/src/features/actions/kinds/transcriptLine.ts`) on right click. `removeTranscriptLines` calls the store action `removeMeetingLines`, then offers the undo through `undoable`. That action calls the command `meeting_recorder_remove_lines`, because only Rust writes transcript lines. A line that another window already removed ends in a reload with no notice.
- The write of Remove line: `remove_lines` in `apps/desktop/src-tauri/src/meeting_recorder/line_removal.rs` is one transaction. It refuses a meeting with a live capture, reads the rows, then deletes them only inside the meeting it names. The rows stay in memory with the undo. `meeting_recorder_restore_lines` writes them back with every column. It refuses when the purge mark moved, when the recording left the meeting, or when an earlier recording joined and shifted the times. Tested in `apps/desktop/src-tauri/src/meeting_recorder/line_removal/tests.rs` and `apps/desktop/src/features/meetings/removeTranscriptLines.sqlite.test.tsx`.
- The scenes: `calendar-meeting-report`, `calendar-meeting-failed`, `calendar-meeting-notes` and `calendar-meeting-transcript` in `CalendarScene.tsx` open the drawer on one tab each. `calendar-meeting-transcript-line` focuses the Remove line button of one line. `useCalendarDrawers` closes the calendar drawers on a real unmount only, so a strict mode remount keeps the drawer.
