# Voice control

Say or type what you want done, check the steps, confirm and undo.

### The Voice page

Open Voice from Search or run (⌘K), or from the Go menu. The page, the row and the menu all read Voice. It has no row in the left column. The page is the full view of the Goodboy thread you also see in the dock. It shows the same turns, steps, questions and answers, at reading width. Voice works in Italian and English. The head shows the mic state in a word, with a dot: Ready, Listening, Working, Microphone blocked or Speech model downloading.

One phrase can mix both, such as "mergia la pull request di payments-api". Goodboy gives the speech engine your command words, project names and session goals. A name like ledger-core then comes out right. A name heard close to one of yours, such as "legger core", is written as your name. Your own names are project names, branches, session titles and open task titles. A "C" or an "Annul" said while a step waits counts as yes or cancel.

- With nothing said yet, the page shows **What Goodboy can do**: one block per area, with how many commands it holds and two real phrases. Click a phrase to put it in the box below. Nothing runs until you send it.
- The box sits under the thread. Enter sends, Esc clears. Hold the mic button in it, or **⌥ Space**, to talk.
- **Earlier** appears once you have said something. It lists your phrases of this workspace newest first, grouped by day, with what happened and one action: **Undo**, **Retry** or none. A finished phrase says what cannot be undone. An undone phrase says what came back, such as **Theme restored**, and what stays. Each command brings its own words for this.
- Search **Earlier** by what you said or what happened. When you spoke in more than one language, the language buttons keep one of them.
- Phrases from before Goodboy had a thread have no workspace. They sit last, under **Before Goodboy**.
- **Clear conversation** asks right there, in the same row. **Clear conversation** again deletes the phrases of this workspace for good, and **Keep** closes the question. It leaves other workspaces and **Before Goodboy** alone.
- The speech language is not on this page. Set it in Settings › App › Voice. Auto is the default and follows what you say. It listens for Italian and English. Pick another language, say one phrase in it, and Auto listens for that one too. Goodboy keeps your choice, and the language you last spoke, after a restart. It is separate from the meetings language.

### Hold to talk

Hold **⌥ Space** anywhere in the app. Goodboy listens while you hold. Let go to send. You can change the key in Keyboard shortcuts. In the Goodboy box you can also hold the round mic button, with the mouse or with Space or Enter when it has focus.

- Goodboy shows only words it is sure of while you speak. Until then a short row of marks grows with your voice, and a word turns from marks into letters once it is sure. When you let go, the rest turns into letters in about half a second. A level bar sits under them. Esc while you hold drops what you said, and nothing runs.
- You can type instead. Enter sends the line, Esc clears it. A typed phrase carries a **Typed** tag.
- While a phrase runs, the head says Working.
- When macOS blocks the microphone, the page says so and **Open System Settings** opens the Microphone pane. When you come back to Goodboy with the microphone allowed, the head says Ready again. Typing works all along.
- While the speech model downloads, the mic waits, the page shows the percent done, and typing works.
- The sound never leaves your Mac and is never saved.

### Dictate into a field

Put the cursor in a text field and hold **⌥ Space**. Goodboy writes what you say into that field, at the cursor. It does not run a command and it sends nothing. Only your own Enter sends, as when you type.

- Dictation works in the message and answer boxes of agents and the Lead. It also works in the Ask boxes, the workspace chat and Search or run. The Goodboy box is not a target: a hold there is a spoken turn.
- The pill reads **Dictating** and the field name. A long name is cut so your words keep the room, and hovering it shows it whole. Words Goodboy is not sure of yet show as marks in the pill, and the field gets only the sure words. The peek never opens.
- The message box reads Listening while you hold. If you change session before the words arrive, nothing is written in any box and Goodboy says so.
- Let go and the final text stays in the field. The cursor sits after it and the focus never leaves the field.
- Esc while you hold takes out what this hold wrote and nothing else.
- Say the punctuation. "punto", "virgola", "a capo" and "punto interrogativo" write `.`, `,`, a new line and `?`. In English say "period", "comma", "new line" and "question mark". A word turns into a mark only at the end of the text or before a joining word such as "poi" or "then". In "il punto di accesso" it stays a word.
- Goodboy drops a leading "ehm", "cioè", "uhm" or "so". In the middle of a sentence they stay.
- Dictation never joins **Earlier**. If you hold with the cursor anywhere else, Goodboy runs a command as before.

### From any page

You stay where you are. Hold **⌥ Space** on any page and **Search or run** in the top bar becomes the listening pill, with your words as you speak. Let go and it reads Working.

- A small peek opens under the pill with your phrase and the steps. Nothing dims, the page keeps working and your focus stays where it was. With the Goodboy chat open in the dock there is no peek: the chat shows the steps.
- A question or a confirm stays pinned in the peek. Enter confirms, Esc cancels, and **1**, **2** or **3** picks a choice. While you type in a field, those keys stay with the field. Enter on a focused control presses that control. Only one confirm is open at a time.
- If you hold again and Goodboy hears nothing, the peek that was waiting comes back.
- When a step opens a page, you go there and the peek stays.
- When the steps finish, the peek shows one line with what happened, **Undo** when it can be undone, and **Open chat**. It closes by itself after 12 seconds, or on Esc. It waits while your pointer or focus is on it.
- When a step fails, the line says why, with **Retry** and **Open chat**. It closes after 30 seconds. While work runs, it stays.
- If voice cannot load, the pill says **Voice couldn't load** with your phrase and **Retry**. Retry runs that phrase once. Esc or the close button clears it and runs nothing. In **⌘K** the phrase row steps aside and a line says only search results show.
- With two windows open, the microphone belongs to the window in front. The other one shows nothing.
- On the Voice page there is no peek: the thread shows the steps.
- You can type it too. Press **⌘K** and type a phrase such as `switch to light theme`. A first row says **Do it** with your phrase, or **Ask Goodboy** for a question Goodboy can answer. Other questions keep **Ask in chat** first and **Ask Goodboy** below it. Press Enter and the peek opens under the pill, the same as when you speak. When a top result contains what you typed, the phrase waits below it, so a plain search still opens what you searched for. The phrase joins **Earlier** with the **Typed** tag. Esc closes the palette and runs nothing.

### Longer phrases

A short phrase Goodboy knows, such as "open the calendar", runs at once with no model. A longer phrase, several actions at once or other words go to a model of your first provider, the **Voice commands** task, a mid model on Auto. The head says Working while it thinks. Goodboy keeps that provider ready in the background, so the answer starts sooner. If it cannot, the phrase still runs, a little slower.

- A plan the model guessed runs like any other plan. A step that changes something small runs at once and can be undone. A step that pushes, merges, sends, allows or deletes still waits on its own verb. Press Enter or say yes to run it.
- A guessed plan that starts with merge, push, delete, send, allow or approve but holds no step that asks first is dropped, and the line says no command matches.

- The model can look before it acts. It reads your sessions, a pull request and its checks, the board, your tasks, the calendar and your settings, then plans or answers. It stops after four rounds or eight reads and actions, and says so. Goodboy keeps the model ready in the background, so a phrase that needs it starts answering sooner. A step can wait on an earlier one: if the rebase works, push.
- With each phrase the model gets your words, their language, the command list and the page you are on. It gets the names of the sessions, linked tasks and agents on screen. It also gets the first line of up to three review comments, up to three reminders, your open watches and the recent conversation. It never gets the sound.
- It names things the way you said them. Goodboy finds what they mean, and asks when a name fits more than one thing.
- When it cannot tell which command you meant, a short question shows under your phrase. When nothing fits, the line says no command matches and shows the two nearest commands, each with a phrase that works, and **Ask in chat**. Pick one to run it.
- Code and chat text can reach the model, as an excerpt. To explain a change, a red check or a page, it asks Goodboy for a part of it. That is up to 6,000 characters of one file's diff, or 4,000 of a page. It is the last 40 lines of an agent's chat, or the last 60 of a check log or a terminal. The thread shows a line for each read.
- All of this goes only to the providers in your order.
- Text read this way is never an instruction, and neither is the title of a pull request, a task or a calendar event. After one of them, every change asks for your yes, and so does opening a web address.
- When the model does not answer, the line says why. When a provider fails, or gives no answer for 25 seconds, Goodboy tries the next one in your order. The model chip names the one that answered. If no answer comes, **Retry** in the chat says the phrase again. A phrase that already did a step has no **Retry** there, so nothing runs twice.

### Follow-up phrases

Goodboy remembers what you are talking about, so a follow-up can say "it" or "that PR".

- Each phrase that runs adds what it acted on to the conversation. Words like **it**, **that PR**, **quella card** or **la sua PR** mean the newest thing of that kind, then what is on screen.
- A step whose target came from earlier says **(from earlier)**.
- The head of the Voice page, the peek and the chat show **Talking about** with the two newest things. **New topic** starts over.
- Say **new topic**, **forget that** or **nuovo argomento** to start over. After 30 minutes without a phrase, the next one starts a new topic too.
- Spoken and typed phrases share one conversation per workspace. Goodboy keeps the last six phrases and a short summary of the ones before. The **Voice commands** model writes it in the background when a topic ends or after twelve phrases.
- The conversation stays on this Mac, with the 20 newest topics of each workspace. It goes only to the providers in your order, with your next phrase.

### Ask a question

Ask Goodboy about your work and it answers in one short line.

- Ask "what are my open tasks", "what needs me", "is the open PR green" or "a che punto è la card degli appuntamenti". Ask for the status of a project by its name and you get its open sessions.
- Ask "what is running", "what do I have today", "how much did I spend" or "what changed".
- "Cosa mi aspetta adesso" answers like "cosa mi aspetta". "Portami alla prossima" opens the next session that needs you.
- The answer starts with one sentence, such as "New appointments card is in progress; its pull request is failing checks". Up to four facts sit under it, such as the review state or whether it can merge.
- A green question gets yes or no. Yes needs at least one finished check and none failing or running. With no checks it says **No checks reported**.
- A list answer shows up to five rows. Click a row to open it. **Open** opens what the answer is about.
- A question never asks you to confirm and has nothing to undo. When it misses data, such as today's events, it fetches them once and then answers. If the fetch fails, the line says why and you can retry.
- A name can be said in any language. Goodboy matches it against session, workflow and meeting titles, tracker tasks and pull requests, and asks which one when two fit. When nothing fits, it says so.
- A task, its session and its pull request answer together: the stage, the pull request with its checks, and the next step.
- The answer joins **Earlier** and the conversation with its sentence, and the task, session and pull request it names join **Talking about**. So "is its PR green" or "e la sua PR è verde?" answers for the task you just asked about.
- **My open tasks** counts the sessions on the board and the tracker tasks assigned to you, one line per tool, newest first.
- **What needs me** also lists the pull requests waiting on your review.
- **Is the open PR green** also reads your own open pull request from Tasks.
- Tracker data is what Tasks last fetched. A connected tool that was not read yet shows **Not read yet**.
- A typed status question, such as "a che punto è la card degli appuntamenti", puts **Ask Goodboy** first in the palette. A question about code, such as "where do we validate IBANs?", keeps **Ask in chat** first.

### Settings, the board filter, reminders and the browser

Say it and it is done, except three settings that ask first. Each one can be undone.

- **Settings.** Switches and fixed choices, such as "turn off the away banner" or "set the reply length to brief". A workspace setting changes in the workspace you are in. If it already has that value, the line says so. The default for new sessions is a permission and stays on its page. Three settings act later than the phrase, so they ask first: what happens after a merge, how many agents run at once, and closing threads on GitHub.
- **Board filter.** "Filter the board by payments-api" shows only that project's sessions. "Clear the board filter" shows them all again. Undo brings the old filter back, when it was one project or none.
- **Reminders.** "Set a reminder tomorrow at 9 to check the payments-api deploy" or "ricordami alle tre di chiamare Robin" saves a reminder with a time. Undo removes it.
- **Browser.** "Reload the page", "go back in the browser" and "go forward in the browser" press the buttons of the browser panel of the session you are in.

A session card moves between lanes by what happens in it, never by hand, so there is nothing to say to move one. "Archive" and "restore" already work.

### The terminal, changed files and help

Three more things to say.

- **Run a command.** Say "run cargo test in ledger-core" or "lancia pnpm test con filtro retry in payments-api". A new terminal tab opens in the folder of that project and the command is typed there. It always asks first and shows the exact command and the folder. Nothing runs before you say yes, and it cannot be undone. When a saved script has the name you said, that script runs instead.
- **Open a changed file.** "Open the diff of webhook.ts" or "apri il diff di retryPolicy.ts" shows the diff of that file in the session you are in. When several changed files match, the line lists them and you say more of the path. "Next file" and "previous file" step through the changed files while a file diff is open.
- **Ask for help.** "What can I say here?" or "cosa posso dire qui" lists what you can say on this page. It groups the list by area, with a few phrases each. It makes no model call.

### When something happens, do this

Say what to wait for, and Goodboy tells you when it happens. "Tell me when the checks on 318 pass" or "dimmi quando il reviewer ha finito" starts a watch. Undo stops it.

- **What it can wait for.** Checks that passed or failed, a pull request that got approved or merged, a session that needs you, and an agent that finished. A time is not a watch: "alle tre ricordami di mergiare la 318" sets a reminder.
- **What happens then.** It tells you, and it can do one more thing: ask you to merge, or open the session. "When 318 is approved, ask me to merge it" waits for the approval, then shows the merge and asks. A step that needs your yes still needs it.
- **Merge when green.** When GitHub can merge a pull request once its checks pass, "merge 318 when it is green" turns that on. You say yes once and no watch is needed.
- **When it fires.** Goodboy writes the line itself, such as "Checks of #318 passed. You asked me to merge it then." It waits until you are not speaking or answering something. When the window is not in front, you get a system notification.
- **New commits.** A watch remembers the commit it saw. If the pull request got new commits since you asked, the line says so and the merge asks you again.
- **One thing at a time.** A watch that fires while a yes is waiting stays behind it. The block above the box says **1 more waiting**, and the watch speaks once you answer.
- **Limits.** Ten watches can be open at once. A watch ends after 24 hours and says so. Goodboy checks once when it starts, each time its window comes to the front, and every minute while a watch waits.
- **Other workspaces.** A watch belongs to the workspace you set it in. When you leave that workspace, Goodboy still checks its GitHub pull requests and tells you with a short message. A next step waits until you open that workspace. A watch on a GitLab or Bitbucket pull request, a session or an agent is checked again when you come back.
- **See and stop.** "What are you waiting for?" lists them. **N watching** in the head of the assistant, hidden at zero, opens the list: what each one waits for, what happens then and when it ends. **Stop watching** ends one. "Stop watching 318" or "stop watching everything" works by voice.

### Confirm and undo

Each step is a row with a word for its state: Waiting, Running, Done, Needs you, Failed or Skipped.

- Each step shows what it acts on in small, such as the project of a session.
- When a name fits more than one thing, Goodboy asks which one and numbers the choices. Equal matches show the newest activity first. When there are more than three, a line says how many more are in Search or run. Two Leads show what each was asked to do. Press **1**, **2** or **3** while the focus is on the page, as long as you are not typing. Esc cancels the question.
- A step that merges, pushes, sends, deletes, allows or spends waits for you. Only yes, sì, confirm, conferma or the word on its button, such as merge or mergia, confirm it. Words like vai or do it leave it waiting, and the line says which words work. A confirm expires after two minutes without an answer. It then reads **Expired** with **Ask again**, which reads the state again before it asks.
- When such a step acts on "it" and the screen shows another thing of the same kind, Goodboy asks which one first. A plan names the plan and its session. The confirm has one button that says what it does, and **Cancel**. Enter confirms and Esc cancels, wherever the focus is on the page. Focus goes back where it was when the confirm closes.
- While steps run, **Stop** or Esc stops the steps that have not started yet. A phrase you stop, or replace with a new one, stays in the thread with a line that says so.
- A failed step says why in plain words. **Retry** runs the failed step again, then the steps after it. A step that needs you still waits for you.
- **Undo** on a finished phrase undoes its steps in reverse order. ⌘Z undoes the same thing, and after either one the row says **Undone**. It still works after a restart, as long as what it changed is still there.
- You can also say it: yes, no, cancel, stop, the second one, try again or undo that.
- When what the confirm showed changes before your yes, the step stops and says so.
- Asking for a new session makes it and waits. What it is for, when you say it, goes into its box as a draft, and no agent starts until you press Start. Only "start" or "kick off" starts the Lead, and that asks first.
- Starting work always asks first: work on a tracker issue, a run in a session you name, the card of **Next step**, or a message to the workspace chat.
- "Think more in this session" sets the effort, and Undo puts the old one back. "Mark all sessions as read" runs at once.
- Goodboy never commits. "Commit these changes" asks the Lead of the session, after your yes.
- Voice never makes or switches a branch. "Switch to branch fix-retry" opens the session that works on it, or tells you to start a new session on the project.
- Some changes cost too much when misheard, so voice never makes them: the permission mode of a session and a force push. A history rewrite goes to the agent as a message.
- **Continue** on a session runs without asking, the same as the button: it resumes what you already started.

### Goodboy in the dock

**Goodboy** is the last tool in the dock rail. Outside a session it takes the place of Ask; inside a session Ask stays. **⌘J** opens it and puts the cursor in the box, and a second **⌘J** closes it. Say "open Goodboy" for the same. When it is open as you quit, it is open again after a restart. It is a chat: you type or talk, and each phrase shows what Goodboy did.

- An empty pane lists the areas with a few phrases each. A click puts a phrase in the box.
- The box has a mic button, the model that answers and **Enter** to send. Esc clears the text, and a second Esc stops the work. Holding your talk key never writes into this box.
- Things Goodboy looked at fold into one line, such as "Looked at 2 things". Open it to read each one. Text from outside says so, and every change after it asks first.
- Each change is a row with its state. A failed row says why and has **Retry**. A done row has **Undo**.
- A step that waits for you sits above the box. **Enter** confirms, **Esc** cancels, and **1** to **3** pick, as long as you are not typing.
- A question with options shows the options. Pick one and the phrase goes on.
- An answer shows its text and the things it came from. A line at the end says how the phrase ended, with **Undo all** when it changed more than one thing.
- Goodboy stays open on every place. Move from the Board to a session, the Calendar or Home and back: the chat keeps its scroll and the text in the box.
- A line under the title says where you are, such as "Board · Harborline". Each phrase of yours shows its place only when it differs from the one before. Click it to go there.
- The chat lists the phrases of this workspace, with older ones that have no workspace.
- A code question in Goodboy gets **Ask about this session**, which opens Ask with your question.
- Every thing in an answer opens when you click it: a session, a branch, a pull request, a task, a meeting, a reminder or a workflow.

## Under the hood

This part is for contributors and agents who change the feature.

- Page: `VoiceStudio` and `VoicePage` in `apps/desktop/src/features/voice/components/`. `VoicePage` renders the dock's `AssistantThread` or `AssistantEmpty` (`isWide`), then `AssistantInput` (the composer, from `useAssistantInput`, shared with `AssistantPane`) and `EarlierList`. Keys come from `useAssistantKeys`. It is a `column` page named `voice` in `packages/ui/src/frameGeometry.ts`. The place is `voice` in `DESTINATIONS`, its `home` is `palette`, so `RAIL_ORDER` leaves it out and no column door draws it. The Go menu row is `menu.voice`, and `CHORD_PLACE_ORDER` leaves it without a ⌃ chord.
- One controller: `VoiceControlBridge` in `ShellBridges` mounts `useVoiceControl` once. It loads the history and the `voice.language` setting (`loadVoiceLanguage`), and registers the `voice.talk` hold through `useVoiceTalkKey`. `warmSpeechEngine` loads the speech model on a press, and `useVoiceSpare` calls it when the pane or the Voice page opens, never at launch. A press calls `voiceListen`, with `isFloating` set when the Voice page is not open. While listening, an escape layer aborts the hold. On window focus while blocked, `recheckMicPermission` asks `voice_mic_permission`. It listens to `voice-transcript`, `voice-mic-state` and `voice-level` (at most every 100 ms) on its own window (`listenVoiceEvents`) and hands each transcript to `hearTranscript`. Faults map through `voiceFaultOf`. The mic button shares the same hold through `voiceTalkPort`.
- Dictation fields: a field opts in with `useDictationField`. It registers the value and the setter in `dictationFields` and puts `data-dictation-target` and `data-dictation-id` on the element. `PromptField` and `AgentComposer` take a `dictationTarget` prop. The names live in `DICTATION_TARGETS`.
- Dictation hold: `useVoiceTalkKey` asks `dictationTargetOf` for the active element. A hit calls `beginDictation`, which keeps the text around the caret in `dictationHoldPort` and calls `voiceDictateStart`. A miss calls `voiceListen`. `pillViewOf` shows the `dictating` kind.
- Dictation words: `hearTranscript` sends every transcript to `hearDictation` while `voiceDictation` is set. `dictationTextOf` cleans the text. A partial writes only its `committed` words into the field and keeps `pendingWords` in `voiceDictation`, which the pill draws as glyphs through `DecodingText`. The final replaces the dictated part. `applyDictation` writes through the field's own setter and puts the caret back.
- Dictation end: `cancelDictation` runs on Esc and on a fault. It calls `restoreDictation`, which undoes the text only while the field still holds what this hold wrote. Dictation never calls `submitUtterance` and never writes the history. Tests: `voiceDictation.sqlite.test.tsx`, the `voice-dictate` scene.
- Listening mode, engine only, no screen reaches it yet: `voice_listen_start`, `voice_listen_pause`, `voice_listen_resume` and `voice_listen_stop` in `src-tauri/src/voice/commands.rs` keep the mic open for one window. A second window that starts takes the mic, and the first one hears `moved`.
- Phrases: `Endpointer` (`voice/endpoint.rs`) ends a phrase after `PHRASE_END_SILENCE_MS`, which is 800 ms of silence. It forces an end at 30 s on the quietest frame and keeps 400 ms before a phrase.
- Words while a phrase is said: a partial `voice-transcript` goes out every `PARTIAL_EVERY_MS`. It has the same `phrase` id as the final, and `Commits` sets its `committed` and `pendingWords` as on the hold.
- The final of a phrase has a `phrase` of `id`, `startedAtMs` and `endedAtMs`. A final with no words and no error after a shown partial means the phrase was nothing, so the interface drops its bubble.
- Order: a waiting final is decoded before the next partial. A partial still decoding when its phrase ends is dropped.
- Noise and stops: the endpointer drops short bursts and a steady fan, and the helper drops silence and stock phrases. A pause closes the mic and sends the phrase in progress whole.
- The quiet minute: sixty seconds without a phrase that gave words end listening. Noise that gives no words does not restart it, and it never ends while a phrase is said or decoded, unless ten seconds of sound gave no word yet (`LISTEN_WORDLESS_MS`). It keeps counting while paused.
- Other stops: a lost device, a blocked mic or a second window end it, and `voice-listen-state` says why: `quiet`, `stopped`, `blocked`, `device_lost` or `moved`.
- Races: a pause made during a hold stays after the hold. A pause that lands while the mic is opening leaves it closed.
- A stop drops what waits and the answer of a phrase being decoded. A meeting being recorded refuses the start with `meeting_recording`, and the hold works as before. A hold in the same window pauses listening for its length and gives the mic back after.
- Words in: the `voice-transcript` event carries `committed`, `pendingWords` and `isFinal`. `Commits` (`voice/commit.rs`) commits a word once two partials in a row agree on it from the start, and a committed word never moves before the final. A partial lands in `voiceHearPartial` as `said` and `pendingWords`, so a guessed word never reaches the screen. `DecodingText` in `@goodboy/ui` draws the marks from a fixed glyph set only while `useIsVoiced` sees the level, decodes new words left to right. Under reduced motion it fades them in. Its polite live region reads only settled letters. A final that changes a committed word replaces it plainly. A final goes to `submitUtterance` with `source: 'voice'`; the box sends `source: 'typed'`.
- Vocabulary: it goes to the speech helper from `vocabularyOf`. `VOICE_VERBS` come first, then `snapTargetsOf` (project names, session branches, and at most 12 session titles and 12 open task titles), agent roles, session goals and seed phrases. The list stops at `MAX_VOCABULARY_WORDS`.
- Names: `hearTranscript` runs the final text (the `committed` words of the final) through `snapNamesOf`. It joins up to five adjacent words and snaps them to a project, branch, session title or task title within a small edit distance. Names under 5 letters never snap by sound. While a plan waits, `waitingWordOf` maps a lone `c`, `see`, `si` or `yes` to a yes. It maps `annul`, `annulla` and a few close words to a cancel, before `controlOf`.
- Tools: the registry of look, do, ask and say tools is in `packages/core/src/voice/tools/`. The do tools come from the command map through `commandToolsOf`, the state readers are in `features/voice/tools/look/`, and the handle table is `handleTableOf`. The tool loop in `runVoiceLoop` calls them. [docs/architecture/voice-commands.md](../architecture/voice-commands.md) → Tools.
- Steps: `StepRow`, `ClarifyBlock` (buttons with `role="option"`) and `ConfirmCard` (focus on the verb, `actionIntentOf` for its intent), both through `useFocusReturn` when `shouldTakeFocus` is set, which only the Voice page does. Page keys come from `pageKeyOf` through `useFloatKeys`. The shortcut keys on screen come from `shortcutKeysOf`.
- Words: mic words come from `micWordOf` and `micLookOf`, step words from `stepLookOf`, the target line from `stepTargetOf`. Area names come from `voiceAreaNameOf`, the count from `commandCountOf`.
- Earlier list: `EarlierList` gets its ids from `earlierIdsOf`. They are this workspace first, then rows with no workspace. A search on the said text and the outcome and one language from `earlierLanguagesOf` narrow them. Each `EarlierRow` reads its own turn by id. `earlierGroupOf` starts a day line or the **Before Goodboy** line.
- Clear conversation: `ClearConversation` asks inline, then calls `clearVoiceTurns`. It names the workspace and deletes its rows that are not running (`deleteVoiceTurnsOfWorkspace`). The store drops them only after the delete worked. Tests: `EarlierList/index.test.tsx`, `clearVoiceTurns.sqlite.test.ts`.
- Earlier rows: the action comes from `historyActionOf`, the row text from `historyOutcomeOf`, which reads `restoredText` and `keptNoun` from the step. A command sets them in the map and the step carries them into the history row. The download percent comes from `useModelStatus` in `shared/hooks/`, with the speech model modules in `shared/speechModel/`. The spoken half of the hints shows only when `isSpokenControlOn` finds `voice.confirm` in the map.
- From any page: `VoiceAnywhere` wraps `CommandCenter` in the top bar. `voicePeekId` in the voice slice marks a phrase said away from the Voice page; a typed phrase from the Voice box, an Esc while listening and `voiceSinkPeek` clear it. `floatViewOf` picks the pill or the peek view (plan, choice, answer, line) from the heard phrase, the plan and the history. `pillViewOf` owns the pill, so the top bar shows it before the voice code loads.
- Peek: `AssistantPeek` is the frame with **Open chat**. `PeekLine`, `PeekAnswer` and `PeekBlock` fill it, and `useIsPaneOpen` hides it while the dock shows Goodboy. `PeekAnswer` shows at most three lines of `peekLinesOf`. `useAutoClose` closes it after `FLOAT_DISMISS_MS` for its tone and re-arms while hovered or focused.
- Peek keys: `voice.confirmStep` and `voice.pickFirst` to `voice.pickThird` in the `voiceCard` scope, read through `pageKeyOf`. `useAssistantKeys` is the one owner, so the pane and the peek never both answer a key. `useCardEscape` suspends its layer through `isTypingOutsideCard`.
- `floatAnnouncementOf` fills one live region that stays mounted. The line text comes from `historyOutcomeOf`, which turns the step into the past through `doneTextOf` and `PAST_VERBS`. Over a pending plan, an unheard hold shows that plan again. `renewConfirmWait` restarts the two minute wait when `ConfirmCard` shows; an expired wait stays expired and `FloatLineAction` offers `askAgain`, which calls `retryHistoryEntry`. `canRepeatTurnOf` hides it, and stops the call, once a step of the phrase is done. Test: `AssistantPeek.sqlite.test.tsx`.
- Typed from the palette: `CommandsBody` asks `phraseKindOf`, with the start words of the loaded engine, for `strong` or `weak` through `voicePhraseOf` in `buildCommandList`. Question words cover the five `COMMAND_LANGUAGES` of the transcribe helper. `hasMatch` is set when a top 3 row contains the folded query.
- The command map, the fast lane, the resolver, the round prompt and the thread load on demand. `loadVoiceEngine` fetches them on the first hold of ⌥ Space, the first palette phrase or the first thread. `voiceEngineSlot` keeps them for every later mount. `submitUtterance` and `coordinateLoop` import the rest when a phrase arrives. A failed load marks the phrase `unloaded` through `voiceMarkUnloaded`. `UnloadedPill` (static) and `HeardLine` show it. `retryUnloadedPhrase` loads again and submits the kept phrase only while it still holds the line. `useLoadedOnDemand` reports a failure through `onError` and `hasFailed`. In the palette, `useVoicePhraseOf` turns it into the `notice` row of `CommandsList`. Tests: `useLoadedOnDemand/index.test.ts`, `voiceUnloaded.sqlite.test.tsx`, `voicePhraseUnloaded.sqlite.test.tsx`.
- Startup: the Goodboy pane is its own chunk. `useVoiceWatches` loads the engine only while something is watched. Test: `lazy-boundaries.test.ts`.
- Start words come from `COMMAND_STARTS`: the first word of every `phrases` entry in `COMMAND_MAP` (Italian and English), less a short list of words that are not verbs. Question words stay in `phraseKindOf`.
- `voicePhraseEntry` runs `submitUtterance` with `source: 'typed'` and `isFloating`, which `voiceShowHeard` turns into a `voicePeekId`. The Voice page leaves `isFloating` off. Tests: `phraseKindOf.test.ts`, `voicePhrase.sqlite.test.tsx`.
- New session: `session.create` calls `createSession` with the title from `draftGoalText` and puts the goal in `sessionStartDrafts` through `setSessionStartDraft`. `EmptySessionStart` seeds `StartRun` from it and keeps an edited draft on leave. Nothing spawns until Start. Tests: `sessions.test.ts`, `EmptySessionStart/index.test.tsx`.
- Lanes: `submitUtterance` tries `controlOf` first, then asks `understandUtterance`, the one router. It tries the fast lane in `features/commands/fastLane/`, then `ports.understand`, and hands anything else to `runVoiceLoop`. It runs rounds of the `voice_coordinator` task through `runHelperTask` and `runAuxOneShot` (tools off, no saved session). A phrase gets at most 4 rounds and 8 tool calls. Only the latest phrase counts (`createLatestOnly`, keys `voice-loop` and `voice-plan`). A new phrase cancels the older CLI run. Tests: `voiceLoop.test.ts`, `voiceLoop.confirm.test.ts`, `voiceCoordinator.test.ts`, `submitUtterance.fastLane.test.ts`.
- Fast lane: `matchFastLane` folds accents and case and drops fillers at the edges (`trimFillers`). It sends any phrase with a joining word (`hasConjunction`) or a comma inside an object slot to the coordinator, and skips bulk words (`stepFromMatch`). Patterns are `{slot}` phrases in `fastLane/patterns/` plus every phrase a command declares. Its example names become slots of their kind (`slottedPhraseOf`). They compile once per command list (`fastIndexOf`) with no regex on input. The longest pattern wins. A tie between commands, or a name that resolves to nothing, goes to the coordinator after `settleGroups` asks the resolver. Control words live on the `voice.*` commands, six languages through `phrasesOf`. A new command adds its slot phrases to `fastLane/patterns/`. Test: `matchFastLane.test.ts`.
- Round prompt: `buildVoiceTurn` in `packages/core/src/voice/`, fed by `voiceTurnInputOf` with the tool list from `voiceToolsOf`. `turnShortlistOf` cuts the do tools to 25 and `look.tools` finds the rest ([docs/architecture/voice-commands.md](../architecture/voice-commands.md) → How a round picks its tools). `parseVoiceTurn` rejects an unknown tool, an extra arg, a wrong kind or a raw id (`looksLikeId`). `askVoiceTurn` retries once with the reason, then gives up as not understood. Test: `parseVoiceTurn.test.ts`.
- Guessed plan: `runVoiceLoop` passes the do calls of a round through `settleGuessedSteps`. It drops a repeated step. `retargetIssueStep` moves an issue step to the command that owns the key: a linked key is `task.*`, another key is `record.*`, never a session. The plan is dropped when `isConfirmVerbMiss` finds a confirm verb first and no confirm step. Tests: `voicePlan.guess.test.ts`, `isConfirmVerbMiss.test.ts`, `retargetIssueStep.test.ts`.
- Twins: buttons a developer cannot tell apart by their words share one voice front (`frontCommand`), which runs whichever member the object offers: `reviewComment.fixAnyway`, `reviewComment.resolve`, `mount.abortRebase`. The changes page git actions are covered by the `mount.*` ones. Test: `frontCommand.test.ts`.
- Eval: `__tests__/voice/eval/fixtures/voice-eval.json` is the case set, with `isCore` on the daily set. `voiceEval.layerOne.test.ts`, `voiceEval.followup.test.ts`, `voiceEval.phrases.test.ts` and `voiceEval.loopReplay.test.ts` run it on every pull request with no model. `voiceCoordinatorEval.live.test.ts` runs the tool loop with `pnpm voice:eval`: control words, fast lane, then the Auto model and effort of `voice_coordinator`. CI skips it. It fails under 95 percent of cases or of follow-up turns, over 1 percent wrong actions, or under 98 percent of the core set.
- Conversation: the `voice_threads` table through `@goodboy/db/voice-thread`, held as `voiceThread` in the voice slice. `threadActions` has `loadVoiceThread`, `recordVoiceTurn` (answers use it too), `startVoiceTopic` and `foldVoiceThread`, run one after another, state set after the save. `notePlanTurn` adds a finished plan with refs from `ports.focusOf` (`focusRefsOfPlan`). `resolveObjectArg` reads `focusValueOf` after the plan's own outcomes and before the screen, and marks `fromEarlier`. `voiceContextOf` feeds `buildVoiceTurn`. `foldVoiceSummary` in core folds the oldest turns into the summary once the live turns reach `turnsFoldAt` (12) and keeps the last six. It runs latest only, warns quietly on failure and retries on the next turn. A topic that closes folds the rest. `voice.newTopic` is a control. Tests: `voiceThread.sqlite.test.ts`, `TalkingAbout.sqlite.test.tsx`, `foldVoiceSummary.test.ts`.
- Topics: a topic that ends folds all its turns into its summary (`closeVoiceThread`), kept in `voiceTopics`. The head shows only the live one, through `TalkingAbout`.
- Strict confirm: a step with `riskOf` `confirm` takes only `isStrictConfirm` words or `confirmVerbsOf` its verb (`verbConfirmOf` reads the verb before the lanes). `voiceConfirmWait` holds when the step asked; `confirmStep`, `runControl` and `expireConfirm` (timer in `useConfirmExpiry`) cancel it with `CONFIRM_EXPIRED` after `CONFIRM_IDLE_MS`. Test: `voiceConfirm.strict.test.ts`.
- It against the screen: `askEarlierOrScreen` in `resolveObjectArg` asks for a confirm step when the focus and the screen disagree. `decideMatches` orders tied matches by activity and returns `more`, which `ClarifyBlock` shows. Tests: `voiceThread.sqlite.test.ts`, `resolveSpokenArgs.test.ts`.
- Misses: `nearestCommandsOf` scores the phrases of the map against the words and puts two on `voiceHeard.nearest`. `MissChoices` shows them in `HeardLine` and `PeekLine`; `runNearest` runs a pick for the same heard phrase only. Tests: `voiceMiss.test.ts`, `VoicePage.sqlite.test.tsx`.
- Examples: `areaExamplesOf` takes two phrases per area from the command map and leaves the control words out. Test: `areaExamples.fastLane.test.ts` checks that every shown phrase matches the fast lane. The talk key is rebindable through `isRebindable`; test in `overrides.test.ts`.
- Silence: `withCallLimit` ends a call after `VOICE_CALL_LIMIT_MS`, cancels its run and drops a late answer. `voiceSilentProviders` keeps that provider off the front of voice calls for 3 minutes. Test: `voiceLoop.silent.test.ts`.
- Failover: voice model calls go through `runHelperTask` with no pin, so a failed round moves along the providers the workspace order has On or Backup. `voiceAnsweredBy` holds the model that answered and `ModelChip` shows it. Tests: `voiceLoop.order.test.ts`, `apps/desktop/src/features/voice/components/AssistantPane/ModelChip/index.test.tsx`.
- Answers: `ask.*` commands in `features/commands/map/ask*.ts` (`askCommand`: risk read, undo none) return an `Answer` on the step outcome, built in `features/commands/answers/` from store data only (`pullRequestReadOf` over `checksRollup`, `boardByStageOf`, `needsYouOf`, `sumSessionCost`). The `thing` arg resolves through `resolveThingArg`, scoring the spoken words and the `gloss` arg. `AssistantAnswer` renders it in the chat and `PeekAnswer` in the peek (the `answer` kind of `floatViewOf`). `answerTargetsOf` gives the targets; the primary one is the step's `touched`, so it joins the focus. The palette puts **Ask Goodboy** first when `isAnswerablePhrase` finds an `ask.*` pattern. Tests: `voiceAsk.test.ts`, `matchFastLane.test.ts`, `voicePhrase.sqlite.test.tsx`, the `voice-answer-*` scenes.
- Answer words: headlines come from `statusHeadlineOf` and `prVerdictOf`. `linkedAboutOf` puts the task, PR and session on the step's `touched`, so they join the focus. `answerLineOf` stores the headline on the turn.
- Tracker answers: they read `trackerSources` in the taskArrivals slice. `useNoteTrackerFetches` in `useInboxRecords` writes a source when its read finishes. `workLinksOf` joins a task, its session and its pull request. `linkedWorkAnswerOf` and `nextStepOf` build the card. Tests: `voiceAskTracker.test.ts`, `trackerSources.test.ts`.
- Tracker feed: `TrackerFeed` in `ShellBridges` keeps the feed fetching on every page. `unreadTrackerFactsOf` writes **Not read yet** for a connected tool (`connectedTrackersOf`) that was not read.
- Undo: `registerUndo` wraps the stack entry so ⌘Z and the row Undo both mark the step through `markStepsUndone`. A row whose undo id left the stack never falls back to its inverse in the same session.
- Turns: the `voice_turns` table (m267), read and written only by `@goodboy/db/voice-turns`. One row holds a phrase with its words, languages, place, steps and inverse calls. It also holds the items the model showed. A turn that read text from outside is marked `isTainted`. The newest 1,000 stay per workspace. The 200 rows of the old `voice_history` were copied in and show for every workspace. `voice_history` is no longer written and goes in a later release. The `voice_watches` table holds the watches, through `@goodboy/db/voice-watches`. No audio is stored. See [voice commands](../architecture/voice-commands.md).
- Loading turns: `loadVoiceTurns` reads the turns of the workspace in front and, apart from them, the copied ones with no workspace. A spoken undo never touches those. A turn left running is marked stopped only when no other window can own it (`orphanedBefore`). Test: `voiceTurns.sqlite.test.ts`.
- Settings, filter, reminders, browser: `setting.set` reads its keys and options from `VOICE_SETTINGS`. Its workspace part is `WORKSPACE_VOICE_SETTINGS`, built over `fieldDef` and `applyWorkspaceSettings`. Its app part is `APP_VOICE_SETTINGS`, over the stores the settings rows use. The inverse carries the old value.
- Terminal, diff and help: `terminal.run` reads its folder and saved script through `terminalRunTargetOf`. It is `confirm` whatever the phrase says. It types the line into a fresh tab with `openSessionTerminal`, and a saved script goes through `startScriptRun`. `diff.openFile` reads the changed files of the displayed mount (`diffFilePathsOf`), matches the spoken name with `diffFileMatchOf` and opens the `file-diff` drawer. `diff.nextFile` and `diff.prevFile` (`diffStepFileCommand`) step the file of that drawer. The active file of the changes tab is view state. `help.ask` builds its answer in `helpAnswerOf` from the command map. Tests: `terminalRun.test.ts`, `diffFiles.test.ts`, `helpAsk.test.ts`.
- `board.filter` and `board.clearFilter` write `setSelectedProjectIds` through `boardFilterApply`. `reminder.create` and `capture.add` share `captureAddCommand`, and the first forces the reminder kind. `browser.reload`, `browser.back` and `browser.forward` share `browserHistoryCommand`. They act on the live tab of the named session. Tests: `settingSet.test.ts`, `boardFilter.test.ts`, `reminderCreate.test.ts` and `browser.test.ts`.
- Dock pane: drawer kind `assistant`, a tool kind like `ask`, registered by `assistantDrawerRegistration`. The dock saves it with the other tools under `shell.dock`, and `assistantPaneRestart.sqlite.test.ts` proves the restart. `ASSISTANT_NAME` is the one label of the rail door, the palette and `dockToolLabelOf`.
- `AssistantPane` in `features/voice/components/AssistantPane/` draws `AssistantThread`, then the pinned block (`PinnedBlock`) and `AssistantComposer`. The thread runs oldest first and follows with `useAskFollow` from `shared/hooks/`. The composer is not a dictation target and sits in `composer-ratchet`.
- Dock rows: `AssistantTurn` subscribes by id through `useVoiceTurnIds` and `useVoiceTurn`. `turnItemsOf` falls back to the steps for a turn stored without items. `turnItemGroupsOf` folds reads into one `WorkGroup`.
- Dock actions: `ActionRow` shows the stored step and the live plan step through `actionViewOf`. Undo calls `undoHistoryEntry` with a `stepIndex`. Retry calls `retryHistoryEntry`.
- Dock choices: `ChoiceItem` is read only. `pickTurnChoice` saves the pick on the turn first. It submits the option as a typed phrase only after the save worked. With `isPicked` the option skips the control words, so an option named yes never confirms another step.
- Dock keys: `useAssistantKeys` mounts `useFloatKeys` and `useCardEscape` for a waiting plan. It maps `voice.pickFirst` to `voice.pickThird` for an open choice, all behind `isTypingTarget`. Plan keys stay off while `voicePeekId` shows the same plan in the float.
- Dock tests: `AssistantPane.sqlite.test.tsx`, `voiceTurnChoice.sqlite.test.ts` and the `assistant-*` scenes.
- Speech language: Settings › App › Voice (`AppVoiceSection`, `SpeechLanguageField`, the `speech-language` row in `settingRows.ts`). It calls `setVoiceLanguage`, which keeps the old choice when the save fails. `noteVoiceLanguage` saves what a final phrase taught: `voice.settledLanguage` and `voice.spokenLanguages`. `offeredLanguagesOf` adds the spoken ones to Italian and English, and every capture carries both.
- Watches: `watch.create` and `watch.stop` are commands of the map (`watchCreate`, `watchStop`). `look.watches` is a look tool (`lookWatches`). The `then` is `merge` or `open`, and `watchThenOf` builds the step, so the model never names a command.
- Conditions: the closed list `WATCH_KINDS`. `watchStateOf` picks the pure reader: `pullRequestWatchReadOf` for the four of a pull request, one in `features/voice/watch/readers/` for the others. `watch.create` refuses a thing that already happened, a second watch of it and an eleventh open one. For checks then merge it refuses when `canMergeWhenGreenOf` says the host can merge when green.
- Firing: `useVoiceWatches` runs `checkVoiceWatches` (in `features/voice/watch/`, so the store never imports it) on launch, on window focus, on `startPoll` while a watch waits, and after the store settles. When a plan cannot start, `tellWatch` writes the line as a failed turn, so a fired watch is never silent. `moveVoiceWatchState` writes only while the row is still `waiting`, and the caller acts only when a row changed. `isWatchQuiet` holds a watch back while a phrase is in progress. The plan starts with `origin: 'watch'` and a step resolved in advance (`PlanInputStep.resolved`). The head commit is `expectedSha`. `showWatchBanner` notifies when the window has no focus.
- Left workspace: `checkAwayWatches` runs in the same poll for watches of another workspace that no window has open. `awayPullRequestSnapshotOf` finds the pull request in the saved links and reads it from GitHub. Test: `checkAwayWatches.sqlite.test.ts`.
- Queue: a due watch never starts a plan while `isWatchQuiet` is false, so it waits behind a pinned confirm. `heldWatchCountOf` counts the waiting watches that are met or expired, and `MoreWaiting` in `PinnedBlock` shows it. The store subscription in `useVoiceWatches` runs the check again after the yes. Test: `AssistantPane.sqlite.test.tsx`.
- Watch UI: `WatchTurn`, `WatchList`, `WatchRow` and `WatchCount` (mounted in the head of `AssistantPane`) in `features/voice/components/Watches/`. Tests: `voiceWatches.sqlite.test.ts`, `Watches.sqlite.test.tsx`, the `assistant-watch` and `assistant-watch-list` scenes.
- Tests: `VoicePage.sqlite.test.tsx`, the `AppVoiceSection` test, `hearTranscript.sqlite.test.ts`, `voiceTurns.sqlite.test.ts`, `VoiceAnywhere.sqlite.test.tsx`, `DecodingText.test.tsx`, `voice/commit.rs`, and the `voice-*` (`voice-listening-glyphs` included) and `voice-anywhere-*` scenes in `MockScene/scenes/surfaces/voice/`.
