# Calendar and reminders

See your meetings next to your agents. Goodboy only reads your calendar, and never changes an event.

### Your day and your week

Calendar in the places rail shows your meetings on an hour axis, with the date of each day and a line at the time now. **Week** shows seven days and **Day** shows one. Each workspace remembers which. The grid opens at your working hours, or an hour before the first meeting, and what already ended fades. Each calendar keeps one colour. A calendar shown as busy only says Busy and never its title. A focus block says your agents keep working through it.

A meeting that lasts the whole day, such as a birthday or a holiday, sits in a strip at the top of its day. A day with no meeting says Nothing today. A week with none says Nothing this week.

**Previous**, **Next** and **Today** in the page head move the grid. So do the keys. Left and right arrows, or K and J, step a week or a day. T goes to today, D shows the day and W the week. The palette lists them while Calendar is open.

A month jumps to any day. It sits on the left of a wide page, and opens from the date in the head on a narrow one. The head always names the range on screen.

The grid fills the page and loses days before it loses width. From 724px of page it shows seven days, with an empty weekend at half width. From 612px it shows five days, from 400px three days around the shown day, and below that one.

The page counts, not the window, so an open Terminal or Browser beside it changes the grid too. When five days leave out a weekend that has meetings, the head says how many, and opens Saturday.

Meetings that start together sit side by side. Two fit in Week and four in Day, never narrower than 64px. A meeting that starts later sits over the earlier one, shifted right. What does not fit folds into **+N**, which lists them.

The page never shows an empty grid for a calendar it cannot read. While the first answer is on its way, it says Reading your calendar.

When every meeting sits in a calendar set to Hide, a notice says so. **Choose calendars** opens the list.

When macOS has closed access, a notice says so. **Reconnect** asks again, or points to System Settings. When a calendar, a link or the saved connections cannot be read, a notice names it. **Retry** reads it once more.

Calendar links work on every system. Calendars on this Mac are offered on macOS only.

With no calendar connected, the page asks you to connect one right there. On a Mac, **Use this Mac's calendars** asks macOS once. **Add a calendar link** opens its form only when you click it. Its **Connect calendar** is the one filled button.

If macOS says no, a line says so and **Open System Settings** opens the right pane. A link that is not https, or one that cannot be read, says why and keeps nothing. **Retry** tries again.

With a calendar connected, **Calendars** in the page head lists each one as a row with its calendars. There you choose whether each calendar shows, shows as busy only, counts as focus or hides. You can also add another, or **Disconnect calendars**. Connections no longer lists the calendar.

### Before a call

Click a meeting to open a card next to it, with the time, where it comes from and the host of its call link. The week stays whole. The card stays inside the page, never over the rails or a tool beside it. On a narrow page it sits at the bottom. Esc, a click elsewhere or a move to another week closes it.

**Join call** opens the call in the app that owns the link, and **Copy link** copies it. A link from a host Goodboy does not know shows that host first and opens only after one more click.

When a call starts within 30 minutes, the card lists the sessions that need you under Before this call, each with **Open**. People lists who is invited, each with an initial. It shows the name, and the address too when the invite had only an address.

### The call chip

A small window opens at the top of your screen, over every app, five minutes before a meeting with a call link. It shows the call and who needs you first, one row each with **Open**. One minute before, it counts down the seconds with **Join call**, **Remind me in 5m** and **Hide**. Meetings without a link, cancelled ones and those in a hidden or busy only calendar never open it.

**Join call** opens the link in the app that owns it. A link from a host Goodboy does not know shows that host first. In the call the chip says how long you have been in and offers **Return to call**.

In the call the chip also offers **Transcribe this call**. Nothing is captured until you start it, for this call only. If the speech model is not on this Mac yet, the chip shows the download first. Then it asks you to tell the others: copy the notice into the call chat, press **Start transcribing**, or **Cancel** and nothing is stored. Pressing Start records that you told them, not their consent.

While it transcribes, the chip shows a red dot and the time, never the text, and the window is hidden from screen sharing and recordings. It cannot be hidden until the transcript is saved, and it comes back if it is closed. The same dot and time show in the top bar, with the word Transcribing in a wide window. The chip offers **Pause**, **Stop** and **Stop and delete**, which asks first and deletes the text captured so far. If only the mic or only the call is heard, the chip says so and opens System Settings. When the text is saved the chip offers **Open meeting**. A call with no calendar event cannot be transcribed.

Joining from the chip or the card, from five minutes before the start, holds banners until the meeting ends. A failed check or a failed push still shows. Then the chip lists what happened while you were away, each with **Open**.

Turn the chip off with **Show the call chip** in Settings, under Notifications. A banner then opens Goodboy on the calendar instead. The chip does not yet know when you share your screen.

### Reminders

Write a reminder under the day and press Enter. The day and the time in the text set when it is due, and Goodboy takes those words out of the reminder. It reads a clock such as 17:00, 9.30, 11pm or 5:30pm, at noon, at midnight, and a bare hour after at or by. It reads today, tonight, tomorrow, a weekday (monday, next friday) and a delay such as in 30 minutes, in 2 hours or in 3 days. A clock already past today moves to tomorrow only when no day was written. With no time at all, a reminder is due tomorrow at 09:00.

Tick a reminder to mark it done, and **Undo** in the toast brings it back. A tick stays after a restart.

A reminder can also wait for something to happen: a call that ends, the checks of a pull request that all pass, or an agent that finishes. **Remind me when CI is green** in the menu of a pull request sets one. It comes due once, when that happens, and stays due until you close it.

A due reminder moves into Needs you, at the top of the Board's Running lane. Click it to open what it names: the pull request or the session. A reminder that names nothing, a call, or something that is gone opens Calendar. Its menu snoozes it for an hour or until tomorrow at 09:00, or marks it done, with **Undo** in the toast.

## Under the hood

- Your day and your week: the place is the `calendar` row of `apps/desktop/src/shared/navigation/destinations.ts`. `openColumnDoor` in `apps/desktop/src/app/components/ShellLeft/columnDoors.ts` opens it. The page is `apps/desktop/src/features/calendar/components/CalendarPage/index.tsx`, a `stage` frame page with the `full` measure in `PAGE_FRAME` and `PAGE_MEASURE` of `packages/ui/src/frameGeometry.ts`, pinned by `pageLayout.test.ts`. Its rows come from `calendarRowsOf` and its facts from `calendarFactsOf`. Each colour comes from `calendarIdentity` in `apps/desktop/src/features/session/timeline/calendarIdentity.ts`.
- The week: `calendarWeekOf` builds the seven days of the shown week. `visibleDaysOf` keeps the days that fit. `calendarWindowOf` picks the hours, the opening scroll and the now line. `calendarViewOf` puts them in one model with the range label. `WeekGrid` in `packages/ui/src/components/WeekGrid/index.tsx` draws it. All-day events go to the `allDay` strip of each day, and `isEmpty` says Nothing this week.
- The fit: `calendarFitOf` in `packages/ui/src/calendarGeometry.ts` turns the page width into days, rail, weekend share and lanes, with the tokens `CAL_HOUR_PX`, `CAL_GUTTER_PX`, `CAL_COL_MIN_PX`, `CAL_LANE_MIN_PX`, `CAL_MORE_PX`, `CAL_RAIL_PX` and `CAL_CARD_PX`. The width is the page content measured with `useElementWidth`, never the window. `blockLayoutOf` places overlaps into lanes, cascades and the `+N` chip. `calendarGeometry.test.ts` sweeps widths from 360 to 1600 and the dock cases of 1024, 1280, 1440 and 1728 so no column goes under the floor.
- Moving through time: the shown day is `calendarShownDay` in the calendar slice (`null` follows today), set by `showCalendarDay`. `useCalendarLoad` reads the week of the shown day, and `CalendarBody` says Reading your calendar until `calendarDay.range` is that week, so a late answer for another week is dropped. `calendarStepOf` steps a week, three days or a day. `CalendarMonth` draws the month, in the rail or in a popover from `CalendarToolbar`. The day or week choice is the `calendar.span` row of `workspace_values`, saved by `saveCalendarSpan` and read by `useCalendarSpan`. The keys are `CALENDAR_SHORTCUTS` in `apps/desktop/src/shared/keyboard/calendarShortcuts.ts`, bound by `useCalendarKeys`; the palette entries are `calendarEntries`. Tested in `CalendarNavigation.sqlite.test.tsx` and `keys.calendar.tsx`.
- Loading and failures: `useCalendarLoad` loads the stored sources, then the week, and returns `reload` for **Retry**. A failed read keeps its text in `calendarSourcesError` and `calendarEventsError`. `CalendarBody` and `FailedSourcesNotice` draw them, and `MacAccessLostNotice` asks macOS again.
- Empty weeks: `CalendarBody` says Reading your calendar until `calendarDay.range` is the shown week. `calendarDay.hiddenCount` feeds `CalendarHiddenNotice`. On macOS `new_ready_store` in `apps/desktop/src-tauri/src/platform/event_kit.rs` asks the system once per read. `events` asks a cold store again up to twice through `retry_while_empty`.
- Connect a calendar: `CalendarBody` draws `CalendarConnect` with no source. `CalendarSourcesButton` in the page head toggles `CalendarSources` once one exists. Both live in `apps/desktop/src/features/calendar/connect/` and share `CalendarConnectActions`.
- Connect on a Mac: `connectMacCalendars` is the only call that may show the macOS prompt. `useCalendarAccess` reads the state on open and never asks. `AccessRefusedNotice` opens the Calendars privacy pane (`open_privacy_settings` with `pane: 'calendars'`).
- Connect a link: `CalendarLinkForm` checks https with `calendarLinkErrorOf`. `connectCalendarLink` lets Rust read the link, keep it in the Keychain and save the source. It takes the link off the Keychain again when the row is not saved.
- A connected source: `ConnectedCalendarSource` lists its calendars through `useCalendarList`, which keeps only the latest answer. Focus is offered to a calendar named Focus or already set to it (`calendarRoleOptionsOf`). A role is written through `setCalendarRole`, after the write.
- Disconnect: `disconnectCalendarSource` clears the Keychain first, then removes the source and its roles. A refusal keeps the source and shows why. There is no undo: the link is gone. Tested in `CalendarConnect.sqlite.test.tsx` and `CalendarPage.sqlite.test.tsx`.
- Before a call: `apps/desktop/src/features/calendar/components/CalendarEventDetail/index.tsx` draws the card. `CalendarCard` anchors it to the block and keeps it inside the page rect with `cardPlaceOf`. The card is `CAL_CARD_PX` wide, right or left of the block, then below or above, and pinned under 520px. It closes when the week, the view or the page width changes. `guestOf` reads a name out of an address for the People list. Goodboy still never reads an email address from the system. `CallActions.tsx` opens a known host through `joinMeeting` and asks first for any other host. Only an opened link reaches the `joined` input of `reduceCallChip`. The count and the rows read `useNowSessions`, the same sessions the Board counts.
- The call chip: `apps/desktop/src-tauri/src/calendar/alerts.rs` times the five minute, one minute, snooze and end moments in the Rust process and fires each once, recomputing within 15 seconds of a wake. It holds only an event id, a start and an end. `useCallChipBridge` in `apps/desktop/src/features/calendar/chip/hooks/useCallChipBridge/index.ts` arms it with `callsOf` and reduces alerts and clicks with `reduceCallChip`. While the chip is up, `useCallChipView` in `apps/desktop/src/features/calendar/chip/hooks/useCallChipView/index.ts` sends the view from `callChipViewOf` to the `call-chip` window. `CallChipWindow.tsx` draws it. Between calls the shell never reads who needs you. Notices wait in `callQuietStore` through `heldDuringCall` in `apps/desktop/src/features/notifications/away/`. The banner instead of the chip is `showCallBanner.ts`.
- Reminders: `apps/desktop/src/features/calendar/components/CalendarPage/CalendarReminders.tsx` lists them. `ReminderInput.tsx` reads the day and the time with `reminderDraftOf`, which uses `reminderClockOf`, `reminderDayOf` and `reminderAfterOf` in `apps/desktop/src/features/calendar/reminderPhrase/`. `markReminderDone` in `apps/desktop/src/store/slices/calendar/markReminderDone.ts` writes the done and its undo.
- Capture words: `parseCapture` in `apps/desktop/src/features/capture/parse/` reads one line in English or Italian into a kind, a due time, the words it struck, the text to save and the `@` and `#` words. It takes `now` once, so a preview and a save of the same line agree. It is not wired to the input yet; `reminderDraftOf` still reads the line until the pen replaces it.
- Reminders in Needs you: `NeedsYouAnnouncementBridge` mounts `useReminderTriggers` from `apps/desktop/src/features/calendar/reminders/hooks/`. It loads the reminders of the current workspace. `isTriggerHeld` reads pull request checks and the agents of the session from the store. For a call end it reads the meetings `useCallEndEvents` lists while such a reminder waits, then the shown calendar day.
- Due reminders: a held trigger calls `fireReminder`, which writes `due_at` once and only while it is empty, so a red check later does not take it back. `dueRemindersOf` is the one list of due reminders; `ReminderNeedsYouCards` draws them after the session cards and `StageBoard` adds their count to the lane. `reminderOwnerOf` picks the context line and the place **Open** goes to. The row menu is `REMINDER_KIND` in `apps/desktop/src/features/actions/kinds/reminder.ts`; the pull request entry is `pullRequestWithReminder.ts`. Tested in `apps/desktop/src/features/calendar/reminders/reminders.sqlite.test.tsx`.
