# Calendar and reminders

See your meetings next to your agents. Goodboy only reads your calendar, and never changes an event.

### Your day and your week

Calendar in the places rail shows your meetings on an hour axis, with the date of each day and a line at the time now. **Week** shows seven days and **Day** shows one. Each workspace remembers which. The grid opens at your working hours, or an hour before the first meeting, and what already ended fades. Each calendar keeps one colour. A calendar shown as busy only says Busy and never its title. A focus block says your agents keep working through it.

A meeting that lasts the whole day, such as a birthday or a holiday, sits in a strip at the top of its day. A day with no meeting says Nothing today. A week with none says Nothing this week.

**Previous**, **Next** and **Today** in the page head move the grid. So do the keys. Left and right arrows, or K and J, step a week or a day. T goes to today, D shows the day and W the week. The palette lists them while Calendar is open.

A month jumps to any day. It sits on the left of a wide page, and opens from the date in the head on a narrow one. The head always names the range on screen.

The grid fills the page and loses days before it loses width. From 724px of page it shows seven days, with an empty weekend at half width. From 612px it shows five days, from 400px three days around the shown day, and below that one. In three days, Next and Previous never skip a date.

The page counts, not the window, so an open Terminal or Browser beside it changes the grid too. When five days leave out a weekend that has meetings, the head says how many, and opens Saturday.

Meetings that overlap sit side by side in equal lanes, each with its title first. Two fit in Week and four in Day, never narrower than 76px. A short meeting keeps its title and time on one line, and a narrow lane shows the title alone. What does not fit folds into **+N**, which sits at the top of the overlap and lists them. Today is marked by its date and the now line, not by a tint.

The page never shows an empty grid for a calendar it cannot read. While the first answer is on its way, it says Reading your calendar.

When every meeting sits in a calendar set to Hide, a notice says so. **Choose calendars** opens the list.

When macOS has closed access, a notice says so. **Reconnect** asks again, or points to System Settings. When a calendar, a link or the saved connections cannot be read, a notice names it. **Retry** reads it once more.

Calendar links work on every system. Calendars on this Mac are offered on macOS only.

With no calendar connected, the page asks you to connect one right there. On a Mac, **Use this Mac's calendars** asks macOS once. **Add a calendar link** opens its form only when you click it. Its **Connect calendar** is the one filled button.

If macOS says no, a line says so and **Open System Settings** opens the right pane. A link that is not https, or one that cannot be read, says why and keeps nothing. **Retry** tries again.

With a calendar connected, **Calendars** in the page head lists each one as a row with its calendars. There you choose whether each calendar shows, shows as busy only, counts as focus or hides. You can also add another, or **Disconnect calendars**. **Accounts**, **Calendar** shows the same list.

### Before a call

Click a meeting to open a card next to it, with the time, where it comes from and the host of its call link. The week stays whole. The card stays inside the page, never over the rails or a tool beside it. On a narrow page it sits at the bottom. Esc, a click elsewhere or a move to another week closes it.

**Join call** opens the call in the app that owns the link, and **Copy link** copies it. A link from a host Goodboy does not know shows that host first and opens only after one more click.

When a call starts within 30 minutes, the card lists the sessions that need you under Before this call, each with **Open**. People lists who is invited, each with an initial. It shows the name, and the address too when the invite had only an address. The organizer is marked, a guest who declined is struck through and faint, and you come last.

On a Mac, **Show photos from Contacts** swaps an initial for the picture on that person's card. It is the only place Goodboy asks for Contacts, and only when you click it. A line above the button says Goodboy reads only a thumbnail, and nothing leaves Contacts. If macOS says no, a line points to **Open System Settings** and the initials stay. **Hide photos from Contacts** turns it off. A guest with no card, or a calendar link, keeps the initial.

### The call chip

A small window opens over every app, five minutes before a meeting with a call link, and offers to transcribe a call Goodboy hears. It shows the call and who needs you first, one row each with **Open**. One minute before, it counts down the seconds with **Join call**, **Remind me in 5m** and **Hide**. Meetings without a link, cancelled ones and those in a hidden or busy only calendar never open it.

**Join call** opens the link in the app that owns it. A link from a host Goodboy does not know shows that host first. In the call the chip says how long you have been in and offers **Return to call**.

Goodboy also notices a call you joined without the chip. It needs no calendar event, and it knows the call apps and browsers it lists. The chip opens by itself, small, and says what it hears, for example **I hear a call in Slack**. It adds when the call started and that it is not on your calendar. If a calendar event with a call link is on, it says which one it matched. A call app matches only an event whose link belongs to that app, so a Slack huddle never takes the name of a Meet event. A browser matches any live event.

The chip has **Transcribe this call** and **Not now**, and **Hide**, which only closes it and silences nothing. Nothing is captured until you press **Start transcribing**. **Not now** drops the chip to the quiet in-call view, which still offers **Transcribe this call**. If nobody answers for five minutes, the chip drops to the same quiet view, so you can still start later, and banners are not held. Only **Transcribe this call** and **Not now** hold banners until the event ends.

A browser can look like a call when you dictate in one tab while another tab plays sound. After **Not now** on a browser call with no event, Goodboy stays quiet about browser calls for 30 minutes. A call in another app is still offered.

In the call the chip also offers **Transcribe this call**. Nothing is captured until you start it, for this call only. If the speech model is not on this Mac yet, the chip shows the download first. Then it asks you to tell the others: copy the notice into the call chat, press **Start transcribing**, or **Cancel** and nothing is stored. Pressing Start records that you told them, not their consent.

While it transcribes, the chip shows a red dot and the time, never the text, and the window is hidden from screen sharing and recordings. It cannot be hidden until the transcript is saved, and it comes back if it is closed. The same dot and time show in the top bar, with the word Transcribing in a wide window. The chip offers **Pause transcript**, or **Resume transcript** while paused, as its strongest button, and **Stop transcript**, quiet and at the far right, which keeps the text.
Two more buttons mute only you. **Pause me** stops writing your voice while the call goes on, and **Resume me** brings it back.

The chip never deletes. To delete, open the meeting. If only the mic or only the call is heard, the chip says so and opens System Settings. When the text is saved the chip offers **Open meeting**.

The transcript also ends by itself. The chip shows the time left first, with **Keep going** beside **Stop transcript**. When it ends is in Transcription.

A call with no calendar event is named after the app and the time it started, for example Slack huddle, 14:05. It has no link, so the chip has no **Return to call**. The meeting goes when **Cancel** or a failed start leaves it with no capture.

Joining from the chip or the card, from five minutes before the start, holds banners until the meeting ends. A failed check or a failed push still shows. Then the chip lists what happened while you were away, each with **Open**.

**Show the call chip** in Settings, under Notifications, is on by default. Off, a banner opens Goodboy on the calendar instead. Off also stops Goodboy from noticing calls, so it reads nothing.

While it is on and this Mac can transcribe, Goodboy asks macOS once a second which apps use sound. It keeps only the call apps and browsers it knows and drops the rest. It reads no audio. The chip does not yet know when you share your screen.

The Calendar page has no reminders section. The pen in the top bar jots a todo, a note or a reminder. **Your list** in the Calendar head opens the page that holds them, with the number of reminders that are due. **Meetings** opens the page of your meeting notes. [Capture](capture.md) says how.

## Under the hood

- Your day and your week: the place is the `calendar` row of `apps/desktop/src/shared/navigation/destinations.ts`. `openColumnDoor` in `apps/desktop/src/app/components/ShellLeft/columnDoors.ts` opens it. The page is `apps/desktop/src/features/calendar/components/CalendarPage/index.tsx`, a `stage` frame page with the `full` measure in `PAGE_FRAME` and `PAGE_MEASURE` of `packages/ui/src/frameGeometry.ts`, pinned by `pageLayout.test.ts`. Its rows come from `calendarRowsOf` and its facts from `calendarFactsOf`. Each colour comes from `calendarIdentity` in `apps/desktop/src/features/session/timeline/calendarIdentity.ts`.
- The week: `calendarWeekOf` builds the seven days of the shown week. `visibleDaysOf` keeps the days that fit. `calendarWindowOf` picks the hours, the opening scroll and the now line. `calendarViewOf` puts them in one model with the range label. `WeekGrid` in `packages/ui/src/components/WeekGrid/index.tsx` draws it. All-day events go to the `allDay` strip of each day, and `isEmpty` says Nothing this week.
- The fit: `calendarFitOf` in `packages/ui/src/calendarGeometry.ts` turns the page width into days, rail, weekend share and lanes, with the tokens `CAL_HOUR_PX`, `CAL_GUTTER_PX`, `CAL_COL_MIN_PX`, `CAL_LANE_MIN_PX`, `CAL_MORE_PX`, `CAL_RAIL_PX` and `CAL_CARD_PX`. The width is the page content measured with `useElementWidth`, never the window. `laneAssignmentOf` gives each overlapping event a lane, and `blockLayoutOf` turns the lanes into equal widths and the `+N` chip. `calendarGeometry.test.ts` sweeps widths from 360 to 1600 and the dock cases of 1024, 1280, 1440 and 1728 so no column goes under the floor.
- Moving through time: the shown day is `calendarShownDay` in the calendar slice (`null` follows today), set by `showCalendarDay`. `useCalendarLoad` reads the week of the shown day, and `CalendarBody` says Reading your calendar until `calendarDay.range` is that week, so a late answer for another week is dropped. `calendarStepOf` steps a week, three days or a day. In three days it pages from the window `windowStartOf` gives, the same one `visibleDaysOf` draws. `CalendarMonth` draws the month, in the rail or in a popover from `CalendarToolbar`. The day or week choice is the `calendar.span` row of `workspace_values`, saved by `saveCalendarSpan` and read by `useCalendarSpan`. The keys are `CALENDAR_SHORTCUTS` in `apps/desktop/src/shared/keyboard/calendarShortcuts.ts`, bound by `useCalendarKeys`; the palette entries are `calendarEntries`. Tested in `CalendarNavigation.sqlite.test.tsx` and `keys.calendar.tsx`.
- Loading and failures: `useCalendarLoad` loads the stored sources, then the week, and returns `reload` for **Retry**. A failed read keeps its text in `calendarSourcesError` and `calendarEventsError`. `CalendarBody` and `FailedSourcesNotice` draw them, and `MacAccessLostNotice` asks macOS again.
- Empty weeks: `CalendarBody` says Reading your calendar until `calendarDay.range` is the shown week. `calendarDay.hiddenCount` feeds `CalendarHiddenNotice`; `hiddenCountOf` counts only the events of calendars set to Hide, never cancelled ones. On macOS `new_ready_store` in `apps/desktop/src-tauri/src/platform/event_kit.rs` asks the system once per read. `events` asks a cold store again up to twice through `retry_while_empty`.
- Connect a calendar: `CalendarBody` draws `CalendarConnect` with no source. `CalendarSourcesButton` in the page head toggles `CalendarSources` once one exists. Both live in `apps/desktop/src/features/calendar/connect/` and share `CalendarConnectActions`, which the Accounts Calendar tab reuses (`CalendarAccounts`).
- Connect on a Mac: `connectMacCalendars` is the only call that may show the macOS prompt. `useCalendarAccess` reads the state on open and never asks. `AccessRefusedNotice` opens the Calendars privacy pane (`open_privacy_settings` with `pane: 'calendars'`).
- Connect a link: `CalendarLinkForm` checks https with `calendarLinkErrorOf`. `connectCalendarLink` lets Rust read the link, keep it in the Keychain and save the source. It takes the link off the Keychain again when the row is not saved.
- A connected source: `ConnectedCalendarSource` lists its calendars through `useCalendarList`, which keeps only the latest answer. Focus is offered to a calendar named Focus or already set to it (`calendarRoleOptionsOf`). A role is written through `setCalendarRole`, after the write.
- Disconnect: `disconnectCalendarSource` clears the Keychain first, then removes the source and its roles. A refusal keeps the source and shows why. There is no undo: the link is gone. Tested in `CalendarConnect.sqlite.test.tsx` and `CalendarPage.sqlite.test.tsx`.
- Before a call: `apps/desktop/src/features/calendar/components/CalendarEventDetail/index.tsx` draws the card. `CalendarCard` anchors it to the block inside `visibleRectOf` with `cardPlaceOf`, again on card growth, grid scroll and window resize. The card is `CAL_CARD_PX` wide, right or left of the block, then below or above, pinned under 520px, and scrolls when too tall. It closes when the week, the view or the page width changes. `guestOf` reads a name out of an address for the People list. Goodboy never asks the system for an email field. `CallActions.tsx` opens a known host through `joinMeeting` and asks first for any other host. Only an opened link reaches the `joined` input of `reduceCallChip`. The count and the rows read `useNowSessions`, the same sessions the Board counts.
- People and faces: `EventPeople` sorts with `guestsSortedOf` and draws `GuestRow`. A guest is `{ name, status, isOrganizer, isYou }`, read from `participantStatus`, `participantRole` and `isCurrentUser` in `platform/event_kit.rs`, and from `PARTSTAT`, `ROLE` and `ORGANIZER` in `calendar/ics/mod.rs`. `useGuestPhotos` reads the Contacts state on open and never asks. `ContactPhotosAsk` is the only caller of `calendar_contacts_request_access`, and `calendar.contactPhotos` records the click. `calendar_guest_photos` takes the event key, finds the event again, runs each participant `contactPredicate` against `CNContactStore` and reads only `thumbnailImageData` off the main thread. It returns `data:` URIs, caches them per event in memory until quit and never logs a name. `useGuestPhotos` drops an answer for another event. The Contacts pane opens through `open_privacy_settings` with `pane: contacts`. No Gravatar code exists.
- The call chip: `apps/desktop/src-tauri/src/calendar/alerts.rs` times the five minute, one minute, snooze and end moments in the Rust process and fires each once, recomputing within 15 seconds of a wake. It holds only an event id, a start and an end. `useCallChipBridge` in `apps/desktop/src/features/calendar/chip/hooks/useCallChipBridge/index.ts` arms it with `callsOf` and reduces alerts and clicks with `reduceCallChip`. While the chip is up, `useCallChipView` in `apps/desktop/src/features/calendar/chip/hooks/useCallChipView/index.ts` sends the view from `callChipViewOf` to the `call-chip` window. `CallChipWindow.tsx` draws it. Between calls the shell never reads who needs you. Notices wait in `callQuietStore` through `heldDuringCall` in `apps/desktop/src/features/notifications/away/`. The banner instead of the chip is `showCallBanner.ts`.
- The offer watch: `useCallPresence` in `apps/desktop/src/features/calendar/chip/hooks/useCallPresence/index.ts` calls `call_presence_watch` from the main window only. It runs while **Show the call chip** is on and transcription is offered. `keepNewerPresence` keeps the highest `call-presence` revision in `callPresenceStore.ts`.
- The offer: `useCallOffer` runs `callOfferOf`. It takes the newest present family that was not offered before. It names the call by the live event of that family (`isCallOfFamily` then `liveCallOf`, five minutes before the start to fifteen after the end) or by `adhocCallOf`. Then it sends the `detected` input to `reduceCallChip`. After `OFFER_SHOWN_MS` it sends `lapsed`, which drops the offer to the quiet in-call view like `accepted`. A quiet in-call view of a call with no event gives way to a new offer. An event call ended by presence is left for the calendar alert, so the held notices reach the summary.
- The offer memory: `callOfferStore.ts` holds the offered episodes, the call on show and the browser silence (`silencedUntilOf`, 30 minutes). `discardEmptyAdHocMeeting` removes the row of a call with no event when Cancel leaves it with no capture (`deleteMeetingIfNoCapture`).
