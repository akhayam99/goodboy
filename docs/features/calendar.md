# Calendar and reminders

See your meetings next to your agents. Goodboy only reads your calendar, and never changes an event.

### Your day and your week

Calendar in the places rail shows your meetings from today onward on an hour axis, with a line at the time now. **Week** shows up to seven days, from today unless you move, and **Day** shows one. You step back to see earlier days. Each workspace remembers Day or Week.

#### Connect a calendar

With no calendar connected, the page asks you to connect one. On a Mac, **Use this Mac's calendars** asks macOS once. **Add a link** takes a calendar link over https and works on every system. If macOS says no, **Open System Settings** opens the right pane. A link that can't be read says why, keeps nothing and offers **Retry**.

Once connected, the Calendars icon in the page head lists your calendars. For each one you choose whether it shows, shows as busy only or hides. Each source has **Disconnect**, and **Accounts** shows the same list under **Calendars**.

#### Read the grid

The grid opens at your working hours, or an hour before the first meeting. Each calendar keeps one colour. A calendar set to busy only says Busy and never its title. The grid shows as many days as the page has room for, and Next and Previous step by that many.

A meeting shows its state without you opening it:

- A meeting that is on pulses, and one that starts within ten minutes says how long is left. Both offer **Join call** when Goodboy knows the link and the block has room for the button. For a short meeting, open it: the drawer has the button too
- A meeting that waits for your answer has a dashed blue edge and a **Reply** mark, and a maybe has a dashed grey edge
- A declined meeting is struck through, and a cancelled one is struck through and says Cancelled
- A transcript and a report show as small icons after the time

Meetings that overlap stack in Week and sit side by side in Day. What doesn't fit folds into **+N**, which lists every meeting of that time. All day events sit in one row above the grid. Busy and focus time sit as a quiet band behind the meetings.

#### Move through time

**Previous**, **Next** and **Today** in the page head move the grid, and the range opens a month to jump to any day. The left and right arrows, or K and J, step through the days. T goes to today, D shows the day and W shows the week. Right click a meeting, or press Shift+F10 on it, for **Open event** and **Copy name**.

While today is on screen, one line above the grid says what is on now and what is next. It names the live meeting and when it ends, your focus time, or the next meeting with its countdown. **Join call** shows on a live or next call. On a live meeting with a link or guests, **Start transcribing** sits beside it. While the transcript runs the line shows the clock and **Stop**.

#### Calls without an event

A call you transcribed with no calendar event, such as a Discord call, shows on the day at the time you heard it. It is grey with a wave mark, and it says Live while it runs. Click it to open the meeting.

When a synced event covers at least half of the call, the drawer asks **Attach to** that event or **Keep it separate**. Attaching moves the transcript onto the event, and **Undo** puts the call back. A call you leave and join again within five minutes [continues the same meeting](meetings.md#transcript).

#### When a calendar can't be read

A notice names a calendar or a link that can't be read, and **Retry** reads it again while the other calendars still show. A link with far too many events counts as one that can't be read. When macOS has closed access, **Reconnect** asks again or points to System Settings. When every meeting sits in a hidden calendar, **Choose calendars** opens the list.

#### Notes and your list

The pen in the top bar jots a todo, a note or a reminder. **Notes** in the Calendar head opens a drawer beside the week with two tabs. **Your list** shows your lines and how many are due, and a box checks a line off, with **Undo**. **Meetings** lists the meetings that hold notes, a transcript or a report. [Capture](capture.md) says how to write them.

### Before a call

Click a meeting to open it in the drawer beside the week, with its time and its source. Esc or Close shuts the drawer. **Open meeting** swaps it for the [meeting](meetings.md), with the tabs Report, Notes and Transcript.

**Join call** opens the call in the app that owns the link, and **Copy link** copies it. A link from a host Goodboy doesn't know shows that host first and opens after one more click. A meeting that is on also shows **Start transcribing**.

When a call starts within 30 minutes, the drawer lists the sessions that need you, and a click opens one. **People** lists who is invited, each with an initial. The organizer is marked, declined guests are struck through and you come last.

### The call chip

Five minutes before a meeting, Goodboy shows a toast in front or a small window over other apps.

**Offer to transcribe when a call starts**, in Settings under **Voice and meetings**, is on by default. When it's off, a system banner reminds you instead, and Goodboy stops noticing calls.

#### Reminders

These reminders are about calls. [Capture](capture.md#reminders) tells about the ones you write.

While Goodboy is the window in front, the toast names the meeting and the time left, with **Join call**. A meeting with no link only reminds you, and **Open event** shows it. When another app is in front, a small window opens in the bottom right corner of your screen instead. The reminder moves between the two when you switch apps.

A calendar toast stays until you dismiss or act on it, or the meeting ends, is cancelled or moves. Cancelled and declined meetings, all day events and those in a hidden or busy only calendar show nothing.

#### Transcribe a call

In the last minute before a call, the window adds **Transcribe call** beside **Join call**. It offers it too once you join, or once Goodboy hears a call. That works for a call with no calendar event, which reads for example **Call in Slack**. Goodboy recognises the call apps and browsers it knows.

**Transcribe call** starts the transcript, for this call only. The first time, a short message asks you to tell the others, with **Copy message** and **Start transcribing**. Once you start from that message, Goodboy doesn't show it again. If you close it, it comes back the next time. Goodboy records nothing about anyone's consent. Later starts take one press, and **Copy message** stays available for a minute.

If the speech model isn't on this Mac yet, it downloads first. The transcript then starts if the call is still on and nothing else is being transcribed. A start that fails says why, with **Retry**.

The cross hides the offer for the rest of the call. If you don't answer for five minutes, it leaves by itself. After the cross on a browser call with no event, Goodboy ignores browser calls for 30 minutes.

#### While the transcript runs

The small window shrinks to a pill with a red dot, the time, pause, stop and a cross. **Stop** asks once, with **Stop transcript** and **Keep going**. The cross hides the pill and the transcript goes on. The window never shows the text, and it is hidden from screen sharing and recordings. Drag it from anywhere but a button, and it keeps its place after a restart.

While Goodboy is in front, the top bar shows the red dot and the time, and the pill stays away. The meeting's drawer and page hold the same buttons.

The window turns into a card when you have to decide. **You left the call** says the transcript is paused and when it ends. If only the mic or only the call is heard, the card says which and opens System Settings. Before the transcript [ends by itself](transcription.md#when-it-ends), the card counts down with **Keep going** and **Stop transcript**.

When the text is saved, the card says **Transcript saved** for eight seconds, with **Open meeting**. A call with no event is named after the app and the start time, for example Slack huddle, 14:05.

#### What it listens to

While that offer is on and this Mac can transcribe, Goodboy asks macOS once a second which apps use sound. It keeps only the call apps and browsers it knows, and reads no audio. When you join a meeting of your calendar through Goodboy, or transcribe one, Goodboy holds the system banners of your sessions until the meeting ends. A failed check or a failed push still shows. A call with no event holds nothing.

## Under the hood

- Your day and your week: `apps/desktop/src/features/calendar/components/CalendarPage/index.tsx` is the page. `calendarViewOf` builds the days, the hours and the range label, and `WeekGrid` in `packages/ui/src/components/WeekGrid/index.tsx` draws them. `calendarFitOf` in `packages/ui/src/calendarGeometry.ts` picks the number of days and lanes from the page width, never the window width.
- Your day and your week, time and keys: the shown day is `calendarShownDay` in the calendar slice (`null` follows today). Only Day or Week is saved, as `calendar.span` in `workspace_values`. The keys are `CALENDAR_SHORTCUTS` in `apps/desktop/src/shared/keyboard/calendarShortcuts.ts`.
- Your day and your week, state: `eventCardOf` reads the phase, your answer and the call link. `loadCalendarEvents` stores cancelled events apart, and only the grid shows them. `nowNextOf` builds the line above the grid.
- Your day and your week, connecting: the forms are in `apps/desktop/src/features/calendar/connect/`. `connectMacCalendars` is the only call that may show the macOS prompt. `connectCalendarLink` keeps a link in the Keychain, and `disconnectCalendarSource` clears it from the Keychain before it removes the source. `apps/desktop/src-tauri/src/calendar/ics/work.rs` caps the work of one read.
- Your day and your week, calls without an event: `adhocEventOf` draws them, and `apps/desktop/src/app/components/CalendarMeetingAttach.tsx` asks whether to attach one.
- Before a call: `apps/desktop/src/features/calendar/components/CalendarEventDetail/index.tsx` draws the drawer. `CallActions.tsx` opens a known host through `joinMeeting` and asks first for any other host.
- The call chip, timing: `apps/desktop/src-tauri/src/calendar/alerts.rs` times each moment in the Rust process and fires it once. `useCallChipBridge` turns alerts and clicks into state with `reduceCallChip` and `reduceCallNotices`.
- The call chip, window: `apps/desktop/src-tauri/src/calendar/alerts_window.rs` decides when the window shows, `apps/desktop/src-tauri/src/calendar/alerts_place.rs` keeps the dragged place, and `apps/desktop/src-tauri/src/platform/quiet_window.rs` keeps a click from activating Goodboy.
- The call chip, detection: `apps/desktop/src-tauri/src/meeting_recorder/presence/families.rs` lists the call apps and browsers. A browser counts as in a call only with input and output both active. `rule_of` in `presence/machine.rs` holds the rules.
- The call chip, offers: `useCallOffer` picks the call to offer. A call that was accepted or dismissed is written to `callOfferStore.ts` and is not offered again.
- The call chip, transcript: `runTranscribeAction` starts it, `resumeTranscribeAfterModel` starts it after a download only if the call is still on, and `endChipCall` releases the held notifications.
- The call chip, traps: a reminder decision stays hidden while the main window is in front, because the toast shows it. A transcript needs a visible sign that it runs, so after five failed tries to open the chip the capture stops. Closing the chip yourself doesn't stop it. A window near the middle keeps the side it was dragged to, so it doesn't jump when a card becomes a pill. A call with no event is known by its key (`isAdHocMeetingOf`), since a missing link doesn't prove it.
- Permissions: `useCalendarAccess` and `useGuestPhotos` read the macOS state when a page opens and never ask. Goodboy never asks the system for an email field, and `guestOf` reads the name out of an address.
- Your day and your week, notes: `NotesDrawer` shows `MeetingsDrawerList` and `YourListDrawerList`, and the count reads `useDueReminders`. The drawer kinds are in [drawer-kinds.md](../navigation/drawer-kinds.md#calendar-drawers).
