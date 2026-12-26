# Capture and Your list

Jot a todo, a note or a reminder from the top bar, and find it again on one page.

### The pen

The pen sits right of the search in the top bar. Click it, or press **⌘⇧K** (**Ctrl+Shift+K** off macOS), and a box opens under it, in the same look as the command palette. Type one line and press Enter. The box closes, and a toast says what was saved, for example "Saved as a reminder for Today 05:00", with your text under it. The toast lets you **Undo** it.

The kind sits at the right of the field as a small control. Click it or press **Tab** to move to the next kind. Once you type, chips show the due time, the meeting after **@** and the repo after **#**. A **Saves** line appears only when the stored text differs from what you typed, and it strikes the date words out. For a reminder, the box says **Fires only while the app is open.** For a bare hour such as "alle 5", it tells you whether it read 05:00 or 17:00. If the time has already passed, Goodboy moves it to the next day and the box says so.

- A date or a time makes a **Reminder**. A line that starts with **note:** or **nota:** makes a **Note**. Anything else is a **Todo**. **Tab** changes the kind. A Note or a Todo keeps the date words in its text.
- Dates and times work in English and Italian: today, tomorrow, tonight, a weekday, "at 9:30", "in 2 hours", "domani alle 9", "venerdì", "tra due ore", "fine giornata". A date works too, such as "4 February" or "il 4 febbraio". A reminder with no time is due tomorrow at 09:00.
- **Recent** shows only while the field is empty. It lists the five latest lines of the workspace, each with its kind and when it is due, in amber when it is late. Click a line to read all of it there. **Your list** beside it opens the page, and stays there even when the workspace has no line yet.
- During a call you joined from Goodboy, new lines link to that meeting and show it as a chip. Its **×** turns the link off.
- The footer lists the keys: **↵** saves, **Tab** changes the kind and **Esc** closes.
- If the save fails, the box keeps your text and shows why.

### Your list

**Your list** opens from **Notes** in the Calendar head, in a drawer that shows how many reminders are due. The drawer's expand icon, the pen's **Open your list** and the search (**Todos**, **Notes**, **Reminders**) open the page. The page starts with a link back to Calendar.

- **Today** holds what is due today and anything overdue, which shows in amber. **Later** holds what is due after today. **No date** holds todos and the reminders that wait for CI, an agent or a call, with the trigger written out, for example "When CI is green on #412".
- **Notes** and **Done** come last. The page shows the current workspace by name, or **All workspaces**.
- Click a line to open it in place, whole, with its line breaks. Select its text to copy it. **Edit** changes the text, and **⌘↵** saves. **Esc** closes it.
- A reminder has a date field there too. Type it in words, such as "4 February at 9:30". The day it moves to shows before you save.
- Tick a line to mark it done. Each line has one menu, on its **⋯** and on a right click: **Snooze 1 hour**, **Snooze to tomorrow 09:00**, **Edit**, **Start a session** and **Delete**. Done, snooze, edit and delete each show **Undo** in the toast. On a Friday or a Saturday the morning is **Monday 09:00**.

### Reminders

A reminder comes due once, at its time, in any workspace, even when you are looking at another one. It moves into Needs you, on the Board, with the name of its workspace when that isn't the one you are in. Its menu snoozes it for an hour or until the next working morning at 09:00, or marks it done. By voice, "until tomorrow" means tomorrow at 09:00, also on a Friday.

Click its card to read and edit all of it there. A reminder that belongs to a session or a pull request opens that instead. On the toast, **Show all** shows a long text whole.

Goodboy also shows one system banner for it, from the main window only, so two windows give one banner. When Goodboy is in front, the banner is a toast that leaves by itself once the reminder is done, deleted, moved or snoozed, in either window. During a call the banner waits and shows when the call ends. A reminder that came due while Goodboy was closed shows in Needs you at the next launch, with no banner. If macOS blocks banners, the reminder still lands in Needs you. A reminder can't fire while Goodboy is closed.

## Under the hood

This part is for contributors and agents who change the feature.

- Storage: a todo, a note and a reminder are rows of `reminders` with a `kind`, written by TypeScript only. The slice is `apps/desktop/src/store/slices/capture/`, mounted by `createCalendarSlice` so `store.ts` stays under its ceiling. `captureEntries` is one flat list across workspaces. Every action names its workspace and applies state after the write. Each action has an undo. `addCaptureEntry` deletes the row. `markCaptureDone` reopens only the same `done_at`. `snoozeCapture` restores the earlier time, and a stored `0` means not snoozed. `deleteCapture` inserts the row again. A line linked to a meeting goes through `ensureMeeting` (`@goodboy/db/meeting`) in the same step.
- An edit: `editCapture` writes the text, and the time of a reminder with it, in one write. A new time clears the snooze, and the undo restores all of it.
- The words: `parseCapture` in `apps/desktop/src/features/capture/parse/` reads the line with one captured `now`. `useCaptureComposer` keeps that result, so the preview and the save agree. `captureDraftOf` applies the kind the user chose, `captureLinksOf` matches `@` and `#` words to today's events and the workspace repos, and `captureSaveOf` builds the write.
- The pen: `PenButton` in `apps/desktop/src/app/components/AppTopBar/` is an `IconButton` of `TOP_BAR_CONTROL.square` right of the search. It loads `CapturePopover` on first open, 480 px wide and as tall as its content. The popover draws `KeyFooter` and removable `Chip`s from `packages/ui`, `CaptureKindControl` for the kind, and `captureRecentRowOf` for each Recent row. The when and the late colour come from `reminderWhenOf` and `isCaptureOverdue`, like Your list. `captureSavedMessageOf` writes the toast in `addCaptureEntry`. `topBarWidth.test.tsx` pins the pen at 28 px and the search at `w-50` or more at 1024 and 1280. The shortcut is `capture.open`, see [Keyboard](keyboard.md).
- Your list: a `column` page named `yourList` in `packages/ui/src/frameGeometry.ts`, opened as the `yourList` studio. `railPlaceOf` keeps the Calendar door lit on it. `storedStudioOf` does not save it. `yourListSectionsOf` makes the sections. The row menu is `CAPTURE_LINE_KIND` in `apps/desktop/src/features/actions/kinds/captureLine.ts`. **Edit** goes through the rename request and `YourListRow` listens for it. `CaptureLineOpen` draws an open line in Your list, in Recent and on the Board card (`ReminderOpenCard`), and `captureDateOf` reads the date words with `parseCapture`.
- One count: `dueCapturesOf` is the only list of due reminders. `useDueReminders` feeds the Needs you cards, the Board lane count and the number beside **Your list**.
- One owner: `useReminderTriggers` loads every workspace's lines every 30 seconds in each window, and fires the held triggers of its own workspace. `useReminderBanners` shows banners in the main window only. It holds them while `callQuietStore` has a call running, skips what was due before launch, and dedupes by `reminderBannerKeyOf`, the id and the due time. `reminderBannersOf` is the pure part. Tested in `reminderBannersOf.test.ts`, `useReminderBanners/index.test.tsx` and `reminders.sqlite.test.tsx`.
