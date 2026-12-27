# Notes and reminders

Write a note from the top bar, and find it again in the same box.

### The pen

The pen sits right of the search in the top bar and opens your notes, with one box to write and to find.

A yellow dot on the pen says something is late, in any workspace. It goes when you finish the note or put it off.

Click it, or press **⌘⇧K** (**Ctrl+Shift+K** off macOS). Type and press **Enter**: the note is saved and the box closes. A toast says what was saved, with **Undo**.

- **⇧↵** adds a line, and a paste keeps its lines. The first line is the title.
- What you typed stays when you close the box, change page or restart Goodboy. It goes only when it is saved.
- A date makes it a reminder. English and Italian both work: "tomorrow at 9", "in 2 hours", "domani alle 9", "il 4 febbraio". See [what it understood](#what-it-understood).
- **@** links an event of today and **#** links a repo. During a call you joined from Goodboy, a new note links to that meeting, and the **×** on its chip turns the link off.
- If the save fails, the box keeps your text and says why.
- You can dictate it too. **Enter** while words still arrive waits for the last ones, and the box says so. If they never come, what is there is saved and the toast says it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/capture-notes-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/capture-notes-light.webp" alt="The notes under the pen, over the Board: one box to write or find, then Today, Later, Notes and what is done">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### What it understood

The words that make the date are lit in the text, and the day and the hour show under it before you save.

- Press the day or the hour to change it. **Not a date** keeps your words as you wrote them.
- "At 5" can be two hours, so the other one is a press away. From 1 to 7 on another day it takes the afternoon.
- An hour that has passed today becomes tomorrow, and a line says so.
- Words that only look like a date stay words: "version 2.5", "the friday demo", "last friday". When two days are named, it picks none.
- Only the first line is read.
- The first date you write also says that a reminder rings only while the app is open. It says it once.

### It repeats

Say it in the note: "every Monday at 9 check the backups", "ogni primo del mese fattura". The repeat shows beside the hour, and its **×** makes it one time.

- In English and Italian it knows every day, every weekday, a day of the week and every two weeks or more. It knows a day of the month and of the year too.
- It stays one line. **Done for this time** moves it to the next date. Before its date the button says **Skip this time**.
- Missed ones don't pile up. After three weeks away you see "Mon Dec 21, missed 3", and one press goes to the next date from today.
- **Later** moves only this time. **Stop repeating** keeps the note and one last reminder. Each has **Undo**.
- The 31st is the last day of a short month, and 29 February is the 28th when there is no 29th. 09:00 stays 09:00 when the clocks change.
- "Every three days" and two days in one line aren't read, so nothing is guessed.

### Find a note

Type in the same box, and what you already wrote about it shows below, also from inside a long note.

**Enter** always saves what you typed as a new note. **↓** goes to the notes found, and **↵** there opens one. This workspace comes first. A note of another workspace shows its name.

### Your notes

With the box empty you see your notes: **Late**, **Today**, **Later**, **Notes** and what is done.

- **Late** shows three, then the rest. **All to tomorrow** moves all of them to 09:00, with one **Undo**.
- **Late in other workspaces** and **Today in other workspaces** show what is due elsewhere, each with the name of its workspace.
- **Later** also holds what waits for checks, an agent or the end of a call, in words.
- Press the circle when a note is done. It moves to the foot of the list, and the circle there opens it again.
- A right click shows the same steps as the open note.

### An open note

Press a note to read all of it in the same place and change it, and it saves while you type.

- **Done** ticks it off. **Later** moves the reminder to in an hour, tonight, tomorrow, Monday or a day you pick. A note with no date has **Remind me** instead, and **Clear reminder** takes the date away.
- **Start a session** opens a new session with the whole note as its goal.
- **Delete** takes it away, and so does leaving it empty. Both have **Undo**.
- If another window changed the same note, you see both texts and choose. Nothing is written over by itself.

### In the Calendar

A note with an hour stands in the week and in the day, at its hour, with a bell. Press it to open it under the pen.

- Where a meeting is at the same hour, the meeting makes room and the bell stands beside it. In the day view its title fits there too.
- Several at the same hour are one line, such as "4 reminders". Press it to open your notes.
- What is late isn't drawn in the past. It is under **Late** in your notes.

### Reminders

A reminder comes due once, at its time, in any workspace, even when you are looking at another one. It moves to **Late** in your notes, under the pen, with the name of its workspace when that isn't the one you are in. Its menu snoozes it for an hour or until the next working morning at 09:00, or marks it done. By voice, "until tomorrow" means tomorrow at 09:00, also on a Friday.

Press it to open it. By voice, "open the reminder" goes to its session or pull request when it has one. On the toast, **Show all** shows a long text whole.

Goodboy also shows one system banner for it, from the main window only, so two windows give one banner. When Goodboy is in front, the banner is a toast that leaves by itself once the reminder is done, deleted, moved or snoozed, in either window. During a call the banner waits and shows when the call ends. A reminder that came due while Goodboy was closed is under **Late** at the next launch, with no banner. If macOS blocks banners, the reminder is still there. A reminder can't fire while Goodboy is closed.

## Under the hood

This part is for contributors and agents who change the feature.

- Storage: every note is a row of `reminders`, written by TypeScript only. The first line is `text` and the rest is `body`, split by `noteWordsOf`. The slice is `apps/desktop/src/store/slices/capture/`, mounted by `createCalendarSlice` so `store.ts` stays under its ceiling. `captureEntries` is one flat list across workspaces. Every action names its workspace, applies state after the write and has an undo.
- Kinds: a new note is a `todo` with no date and a `reminder` with one. Older rows of kind `note` and the notes of a meeting stay as they are and look the same. `captureAtOf` gives the time a row waits for, whatever its kind: the later of `due_at` and `snoozed_until`, where a stored `0` means not moved.
- An edit by voice: `editCapture` writes the text, and the date said with it, in one write. A new date clears the snooze, and the undo restores all of it.
- It repeats: `repeat_rule` holds the pattern and the minute of the day, such as `week:1@540` or `month:31@540`, read by `repeatRuleOf`. A word it does not know is kept, shown as "Repeats" and never moved. `due_at` is the date it waits for, and nothing is written when a date passes: `missedRepeatsOf` counts from it. `finishRepeat` and `stopCaptureRepeat` write the next schedule only over the one they read, so two windows move a date once, and the undo needs the date it wrote.
- Two windows: each write is announced through `announceCaptureChange`, and the other window loads that workspace again. `saveCaptureWords` writes only when the stored words are still the ones the edit started from (`replaceReminderWords`).
- What is typed: `apps/desktop/src/store/slices/notes/` holds the panel, the draft of the box and the open edits. Both are also kept in local storage, a draft per workspace and window. `loadNoteDraft` takes over the draft of a window that is no longer open.
- The words: `parseCapture` in `apps/desktop/src/features/capture/parse/` reads the first line with the `now` of the last key. It gives the time and the places of the words it read, so `NoteMirror` lights the words that are cut from the saved text. `scanCapture` holds what is not a date. `noteDueOf` puts what you pressed over what you wrote, `captureDraftOf` builds what is saved, voice included, and `captureLinksOf` matches `@` and `#` words to today's events and the workspace repos.
- The panel: `PenButton` in `apps/desktop/src/app/components/AppTopBar/` loads `NotesPanel` on first open. `noteSectionsOf` makes the sections, `noteHitsOf` the search, and `NoteRows` draws only the rows in view. The row menu is `CAPTURE_LINE_KIND` in `apps/desktop/src/features/actions/kinds/captureLine.ts`. The shortcut is `capture.open`, see [Keyboard](keyboard.md).
- In the Calendar: `calendarLinesOf` makes the lines of a day from the notes of the workspace, and `blockLayoutOf` in `packages/ui` makes room for them.
- One count: `dueCapturesOf` is the only list of due reminders, and `dueNotesOf` splits it into late and due today. `dueEverywhereOf` gives both for every workspace, with the part that is not here, so the panel and any other page say the same number. The dot on the pen reads `useLateNotes`.
- One owner: `useReminderTriggers` loads every workspace's lines every 30 seconds in each window, and fires the held triggers of its own workspace. `useReminderBanners` shows banners in the main window only. It holds them while `callQuietStore` has a call running, skips what was due before launch, and dedupes by `reminderBannerKeyOf`, the id and the due time. `reminderBannersOf` is the pure part. Tested in `reminderBannersOf.test.ts`, `useReminderBanners/index.test.tsx` and `reminders.sqlite.test.tsx`.
