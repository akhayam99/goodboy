# Calendar and reminders

See your meetings next to your agents. Goodboy only reads your calendar, and never changes an event.

### Your day and your week

Calendar in the places rail shows today's meetings as one list, with the start, the length and when each one begins. **Week** shows the same meetings as five or seven day columns. Each calendar keeps one colour. A calendar shown as busy only says Busy and never its title. A focus block says your agents keep working through it.

A meeting that lasts the whole day, such as a birthday or a holiday, sits in a strip at the top of its day in Week. A day with no meeting says Nothing today. A week with none says Nothing this week.

The page never shows an empty grid for a calendar it cannot read. While the first answer is on its way, it says Reading your calendar.

When every meeting sits in a calendar set to Hide, a notice says so. **Choose calendars** opens the list.

When macOS has closed access, a notice says so. **Reconnect** asks again, or points to System Settings. When a calendar, a link or the saved connections cannot be read, a notice names it. **Retry** reads it once more.

Calendar links work on every system. Calendars on this Mac are offered on macOS only.

With no calendar connected, the page asks you to connect one right there. On a Mac, **Use this Mac's calendars** asks macOS once. **Add a calendar link** opens its form only when you click it. Its **Connect calendar** is the one filled button.

If macOS says no, a line says so and **Open System Settings** opens the right pane. A link that is not https, or one that cannot be read, says why and keeps nothing. **Retry** tries again.

With a calendar connected, **Calendars** in the page head lists each one as a row with its calendars. There you choose whether each calendar shows, shows as busy only, counts as focus or hides. You can also add another, or **Disconnect calendars**. Connections no longer lists the calendar.

### Before a call

Click a meeting to open its panel beside the page, with the time, where it comes from and the host of its call link. **Join call** opens the call in the app that owns the link, and **Copy link** copies it. A link from a host Goodboy does not know shows that host first and opens only after one more click. When a call starts within 30 minutes, its row counts the sessions that need you. The panel lists them under Before this call, each with **Open**. People lists who is invited.

### The call chip

A small window opens at the top of your screen, over every app, five minutes before a meeting with a call link. It shows the call and who needs you first, one row each with **Open**. One minute before, it counts down the seconds with **Join call**, **Remind me in 5m** and **Hide**. Meetings without a link, cancelled ones and those in a hidden or busy only calendar never open it.

**Join call** opens the link in the app that owns it. A link from a host Goodboy does not know shows that host first. In the call the chip says how long you have been in and offers **Return to call**.

Joining from the chip or the panel, from five minutes before the start, holds banners until the meeting ends. A failed check or a failed push still shows. Then the chip lists what happened while you were away, each with **Open**.

Turn the chip off with **Show the call chip** in Settings, under Notifications. A banner then opens Goodboy on the calendar instead. The chip does not yet know when you share your screen.

### Reminders

Write a reminder under the day and press Enter. The day and the time in the text set when it is due, and Goodboy takes those words out of the reminder. It reads a clock such as 17:00, 9.30, 11pm or 5:30pm, at noon, at midnight, and a bare hour after at or by. It reads today, tonight, tomorrow, a weekday (monday, next friday) and a delay such as in 30 minutes, in 2 hours or in 3 days. A clock already past today moves to tomorrow only when no day was written. With no time at all, a reminder is due tomorrow at 09:00.

Tick a reminder to mark it done, and **Undo** in the toast brings it back. A tick stays after a restart.

A reminder can also wait for something to happen: a call that ends, the checks of a pull request that all pass, or an agent that finishes. **Remind me when CI is green** in the menu of a pull request sets one. It comes due once, when that happens, and stays due until you close it.

A due reminder moves into Needs you, at the top of the Board's Running lane. Click it to open what it names: the pull request or the session. A reminder that names nothing, a call, or something that is gone opens Calendar. Its menu snoozes it for an hour or until tomorrow at 09:00, or marks it done, with **Undo** in the toast.

## Under the hood

- Your day and your week: the place is the `calendar` row of `apps/desktop/src/shared/navigation/destinations.ts`. `openColumnDoor` in `apps/desktop/src/app/components/ShellLeft/columnDoors.ts` opens it. The page is `apps/desktop/src/features/calendar/components/CalendarPage/index.tsx`. Its rows come from `calendarRowsOf` and its facts from `calendarFactsOf`. Each colour comes from `calendarIdentity` in `apps/desktop/src/features/session/timeline/calendarIdentity.ts`.
- The week: `calendarWeekOf` builds it, drawn by `WeekGrid` in `packages/ui/src/components/WeekGrid/index.tsx`. All-day events go to the `allDay` strip of each day, and `isEmpty` says Nothing this week.
- Loading and failures: `useCalendarLoad` loads the stored sources, then the week, and returns `reload` for **Retry**. A failed read keeps its text in `calendarSourcesError` and `calendarEventsError`. `CalendarBody` and `FailedSourcesNotice` draw them, and `MacAccessLostNotice` asks macOS again.
- Empty weeks: `CalendarBody` says Reading your calendar until `calendarDay.range` is the shown week. `calendarDay.hiddenCount` feeds `CalendarHiddenNotice`. On macOS `new_ready_store` in `apps/desktop/src-tauri/src/platform/event_kit.rs` asks the system once per read. `events` asks a cold store again up to twice through `retry_while_empty`.
- Connect a calendar: `CalendarBody` draws `CalendarConnect` with no source. `CalendarSourcesButton` in the page head toggles `CalendarSources` once one exists. Both live in `apps/desktop/src/features/calendar/connect/` and share `CalendarConnectActions`.
- Connect on a Mac: `connectMacCalendars` is the only call that may show the macOS prompt. `useCalendarAccess` reads the state on open and never asks. `AccessRefusedNotice` opens the Calendars privacy pane (`open_privacy_settings` with `pane: 'calendars'`).
- Connect a link: `CalendarLinkForm` checks https with `calendarLinkErrorOf`. `connectCalendarLink` lets Rust read the link, keep it in the Keychain and save the source. It takes the link off the Keychain again when the row is not saved.
- A connected source: `ConnectedCalendarSource` lists its calendars through `useCalendarList`, which keeps only the latest answer. Focus is offered to a calendar named Focus or already set to it (`calendarRoleOptionsOf`). A role is written through `setCalendarRole`, after the write.
- Disconnect: `disconnectCalendarSource` clears the Keychain first, then removes the source and its roles. A refusal keeps the source and shows why. There is no undo: the link is gone. Tested in `CalendarConnect.sqlite.test.tsx` and `CalendarPage.sqlite.test.tsx`.
- Before a call: `apps/desktop/src/features/calendar/components/CalendarEventDetail/index.tsx` draws the panel. `CallActions.tsx` opens a known host through `joinMeeting` and asks first for any other host. Only an opened link reaches the `joined` input of `reduceCallChip`. The count and the rows read `useNowSessions`, the same sessions the Board counts.
- The call chip: `apps/desktop/src-tauri/src/calendar/alerts.rs` times the five minute, one minute, snooze and end moments in the Rust process and fires each once, recomputing within 15 seconds of a wake. It holds only an event id, a start and an end. `useCallChipBridge` in `apps/desktop/src/features/calendar/chip/hooks/useCallChipBridge/index.ts` arms it with `callsOf` and reduces alerts and clicks with `reduceCallChip`. While the chip is up, `useCallChipView` in `apps/desktop/src/features/calendar/chip/hooks/useCallChipView/index.ts` sends the view from `callChipViewOf` to the `call-chip` window. `CallChipWindow.tsx` draws it. Between calls the shell never reads who needs you. Notices wait in `callQuietStore` through `heldDuringCall` in `apps/desktop/src/features/notifications/away/`. The banner instead of the chip is `showCallBanner.ts`.
- Reminders: `apps/desktop/src/features/calendar/components/CalendarPage/CalendarReminders.tsx` lists them. `ReminderInput.tsx` reads the day and the time with `reminderDraftOf`, which uses `reminderClockOf`, `reminderDayOf` and `reminderAfterOf` in `apps/desktop/src/features/calendar/reminderPhrase/`. `markReminderDone` in `apps/desktop/src/store/slices/calendar/markReminderDone.ts` writes the done and its undo.
- Capture words: `parseCapture` in `apps/desktop/src/features/capture/parse/` reads one line in English or Italian into a kind, a due time, the words it struck, the text to save and the `@` and `#` words. It takes `now` once, so a preview and a save of the same line agree. It is not wired to the input yet; `reminderDraftOf` still reads the line until the pen replaces it.
- Reminders in Needs you: `NeedsYouAnnouncementBridge` mounts `useReminderTriggers` from `apps/desktop/src/features/calendar/reminders/hooks/`. It loads the reminders of the current workspace. `isTriggerHeld` reads pull request checks and the agents of the session from the store. For a call end it reads the meetings `useCallEndEvents` lists while such a reminder waits, then the shown calendar day.
- Due reminders: a held trigger calls `fireReminder`, which writes `due_at` once and only while it is empty, so a red check later does not take it back. `dueRemindersOf` is the one list of due reminders; `ReminderNeedsYouCards` draws them after the session cards and `StageBoard` adds their count to the lane. `reminderOwnerOf` picks the context line and the place **Open** goes to. The row menu is `REMINDER_KIND` in `apps/desktop/src/features/actions/kinds/reminder.ts`; the pull request entry is `pullRequestWithReminder.ts`. Tested in `apps/desktop/src/features/calendar/reminders/reminders.sqlite.test.tsx`.
