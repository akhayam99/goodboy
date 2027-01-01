# Voice control

Say or type what you want done, check the steps, confirm and undo.

### One chat

**Fido** is the assistant that listens and runs the app for you. It is one chat, in the dock. Open it with **⌘J**, or from Search or run (⌘K), where it opens wide. The chat shows the turns, steps, questions and answers of your phrases. Voice works in Italian and English.

You can call it by name, or not. "Fido, open the calendar" is the same as "open the calendar", and so is "Goodboy, open the calendar". The name is no wake word: nothing listens because you say it. Ask who it is and it answers "I'm Fido", in your language.

One phrase can mix both languages, such as "mergia la pull request di payments-api". Fido gives the speech engine your command words, your project names and the titles of your sessions and open tasks. It adds the English words of the trade, such as drawer, main or rebase. A name like ledger-core then comes out right.

A name heard close to one of yours, such as "legger core", is written as your name. Your own names are project names, branches, session titles and open task titles. A "C" or an "Annul" said while a step waits counts as yes or cancel.

- With nothing said yet, the chat shows one sentence and four example phrases. Click a phrase to put it in the box below. Nothing runs until you send it.
- The box sits under the thread. Enter sends, Esc clears. Click the microphone in it, or tap **⌃ Space**, to talk. While Fido listens the box says so, and you can still type in it.
- The picker in the box is the one used everywhere else, with the provider logo. **Auto** shows the glyph and the model it resolves to, such as "Sonnet 5.6 · Medium". It follows your provider order. A pick sets the **Fido** model of the workspace, the same one Settings shows under Models, and **Back to Auto** clears it.
- The head reads **Fido** with a small status chip, then **N watching** when a watch is open, a widen button, the guide and **…**. The model that answers is the picker in the box. The speaker button of **Read answers aloud** sits there too.
- **Wide** puts the chat at reading width. The widen button in the head turns it on and **Narrow the chat** turns it off. Opening a session, a pull request or a task from a row narrows it, so the thing you opened is not hidden. It is not remembered after a restart.
- **…** holds **New topic**, **Clear conversation** and the panel entries. **Clear conversation** asks right there, in the menu. Confirm deletes the phrases of this workspace for good and Cancel closes the question. You can also say "clear the Fido conversation", and it asks first.
- The chat lists the phrases of this workspace. Phrases from before Fido had a thread have no workspace. They are not shown and not deleted.
- The speech language is not in the chat. Set it in Settings › This Mac › Voice and meetings. Auto is the default and follows what you say. It listens for Italian and English. A short or unclear phrase leans to the language of your last phrases in the same workspace, and a clear one keeps its own. Pick another language, say one phrase in it, and Auto listens for that one too. Fido keeps your choice, and the language you last spoke, after a restart. It is separate from the meetings language.

### Click and it listens

Click the microphone next to **Search or run**, or tap **⌃ Space**. Fido listens, and a small card says so at the bottom right. The chat stays as it was. You hold nothing down and you speak as you would in a chat.

- The microphone is always in the top bar, at one size. It turns red while it listens, and its bars follow your voice. The microphone in the Fido box does the same thing and shows the same state.
- Your words appear on the card as you say them, or in a bubble when the chat is open. When you stop for a moment, they become your message and Fido starts.
- Every phrase Fido hears while it listens goes, as text, to the AI provider you chose. That includes a phrase you did not mean for it. One line says so when you turn it on, until you have seen it once. The sound stays on your Mac.
- You can go on talking while Fido works. If nothing has run yet, the new words join your phrase and Fido starts over with all of it. If something already ran, the new phrase waits and goes next. **Stop** in the box stops the work and drops the phrases that wait.
- A step that waits for a yes takes a spoken yes or no, said after the question showed. A step that merges, pushes, sends, deletes or allows needs its own word, such as "merge". A plain yes leaves it waiting, and the line says which word works. You can say more around the yes when it is about the same step, such as "sì, vai pure" or "yes, update main". Any other sentence is a new message, and the step does not run.
- One answer needs no yes: on Home, with the key held, say one of the answers on the card, word for word or by its place. You have five seconds to undo it.
- Allowing a command by voice works when the whole command fits in the question, or is open on the page. For a longer one the voice says to look at it first.
- Click the microphone again, tap **⌃ Space** again or press Esc to stop. The tap also drops a phrase you had not finished. A phrase already written in the chat still runs. Esc first clears the box, then closes a question that waits, then stops listening. Closing the chat stops it too.
- It stops by itself after a quiet minute, and one line on the card says so. The minute does not count while Fido works on a phrase or waits for your yes. The line also tells you when another Goodboy window took the microphone, or when it was unplugged.
- When another app comes in front, listening pauses and the box says so. It goes on when you come back to Goodboy. A hold in another Goodboy window takes the microphone from a paused one.
- While a meeting is being recorded, the click does not start listening and the card says why. A recording that starts while Fido listens stops it, and the card says so. Holding **fn** still works.
- If you change workspace before a phrase runs, it does not run, and a quiet line names it.
- After a reload of the window the microphone is closed, and you turn listening on again.

### Hold to talk

On a Mac, hold **fn** while Goodboy is in front. The card shows after a third of a second, and your words count from the moment you press. Let go to send. A tap of fn does nothing. Add any other key or modifier, such as an arrow or Shift, and the hold ends and nothing is sent. The orange microphone dot of macOS can flash then, and the sound is thrown away. The same happens when Goodboy stops being in front. Goodboy hears fn only while it is in front, and macOS asks for no permission.

If macOS opens the emoji picker when you release fn, set **Press globe key to** to **Do nothing** in System Settings › Keyboard.

On a keyboard with no fn, hold **⌃ Space** for more than a third of a second. Your words count from the press there too. A shorter press is the tap that turns listening on or off. In a focused terminal ⌃ Space goes to the terminal. With more than one input source, macOS can keep ⌃ Space for itself: pick another key then. Off a Mac the key is **Ctrl Shift Alt Space**. You can change this key in Keyboard shortcuts. The fn row there is fixed.

- One hold lasts 30 seconds at most. At 25 the card says it ends soon, and at 30 Fido sends what it has. If the window hangs or dies during a hold, the microphone closes by itself after about 35 seconds and nothing is sent.
- If you hold again before the words of the last hold are written, Fido drops the last one and the card says so. Two dictations in a row are both written. If the last hold was a dictation and this one is a command, the field goes back to what it held.

- Your words show as plain text while you speak. A word Fido is not sure of yet is fainter, and it turns to the normal colour once it is sure. No bubble shows before the first word. A level bar sits under them. Esc while you hold drops what you said, and nothing runs.
- You can type instead. Enter sends the line, Esc clears it.
- While a phrase runs, the chat shows the working row. With the chat closed, the card shows it.
- When macOS blocks the microphone, the card says so, and **Open System Settings** opens the Microphone pane. When you come back to Goodboy with the microphone allowed, the line goes. Typing works all along.
- While the speech model downloads, the mic waits, the card shows the percent done, and typing works. The line stays until the download ends. When it is ready the line says so for a few seconds, and you click the microphone to talk. A failed download says why and has a button to try again.
- When Fido hears no words, a quiet line asks you to say it again.
- The sound never leaves your Mac and is never saved.

### Dictate into a field

Put the cursor in a text field and hold **fn**. Fido writes what you say into that field, at the cursor. It does not run a command and it sends nothing. Only your own Enter sends, as when you type.

- Dictation works in every field where you write words: messages, notes, names, search boxes and Search or run. The Fido box is not a target: a hold there is a spoken turn.
- Some fields take no dictation: passwords, keys, tokens, numbers, dates, links and email addresses. A form that asks for a key takes none in its other fields either. Code, the terminal, the browser panel and fields you can't edit take none either.
- Selected text is replaced. The words get the spaces and the capital letter that fit the text around them. A name keeps its capital anywhere, and a field of one line takes no new line.
- **⌘Z** takes out what the last hold wrote and gives back the text you had selected.
- The pill reads **Dictating** and the field name. A long name is cut so your words keep the room, and hovering it shows it whole. Words Fido is not sure of yet show fainter in the pill, and the field gets only the sure words. The chat never opens.
- The message box reads Listening while you hold. If you change session or the field closes before the words arrive, nothing is written in any box and Fido says so.
- Let go and the final text stays in the field. The cursor sits after it and the focus never leaves the field. You can type or move the cursor while words arrive, and Fido keeps both.
- Esc while you hold takes out what this hold wrote and nothing else.
- Say the punctuation. "punto", "virgola", "a capo" and "punto interrogativo" write `.`, `,`, a new line and `?`. "punto e virgola" writes `;`. In English say "period", "comma", "new line" and "question mark". A word turns into a mark only at the end of the text or before a joining word such as "poi" or "then". In "il punto di accesso" or "a buon punto" it stays a word.
- Fido drops a leading "ehm", "cioè", "uhm" or "so". In the middle of a sentence they stay.
- You can send before the last words are written. Every box that sends waits for them, and a message box says **Waiting for the last words**.
- If they don't come in 5 seconds, nothing is sent. The box keeps the text and asks "The last words didn't come. Send it as it is?". **Enter** sends it, and **Esc** stops the wait.
- Dictation never joins the conversation. If you hold with the cursor anywhere else, Fido runs a command as before.

### Words you use

Correct a word Fido got wrong and Fido learns it. You dictate "ledger core" and change it to `ledger-core`. Correct it a second time and the word is learned. From then on Fido spells it right, in any field and in what you say to it.

- The first time, a small hint above the field asks **Remember ledger-core?**. Press **Add word** and one correction is enough. The hint goes by itself and comes once for each word.
- Fido reads your correction when you leave the field, send the text or dictate again. It learns only a name or a term that sounds like what it heard.
- It never learns everyday words, numbers, dates, links, or anything from a text that names a password, a key or a token. A sentence you rewrite teaches it nothing.
- Mail is left out: nothing is learned from a mail you write.
- The list is in Settings › Voice and meetings › Words you use. You add a word by hand there, or remove one and undo it. Fido never learns a word you removed again by itself.
- The list holds 200 words, and the ones you use least go first.
- The words stay on this computer and out of a backup export. A word you dictate is part of your text, like any other.

### From any page

You stay where you are. Hold **fn** on any page. A card shows your words as you speak. Let go and the card shows the working row.

- Talking never opens the chat. A small card shows at the bottom right of the page, 16 from its edges. It takes no focus and has no text box, so a field where you type keeps the cursor.
- With the dock open, the card sits left of the dock. It never covers a terminal line or a browser tab, and it hides no tab.
- With listening on and nothing said, the card is a small pill, as wide as its text. It grows when you start a phrase.
- The card says Listening, then your words, then what Fido does now. A line such as "Merging payments-api#318" says it. A phrase with several steps shows them as a short list. Then the card shows a question, one line of what changed with **Undo**, the answer, a failure with **Retry**, or that nothing was heard. When the microphone cannot listen or had to stop, it says why in one line. With the chat open, the chat has that line.
- A change stays six seconds. An answer stays six seconds or the time to read it, twenty at most. Nothing heard stays four. The pointer over the card pauses the time.
- A question, a confirm and a failure stay until you act. A confirm still expires after two minutes, and the card says so in one line. While listening is on, a card that goes falls back to the pill.
- Esc or **Close** shuts the card. It stops listening and cancels a confirm. It never stops work that runs.
- A click on the card opens the chat. With the chat open there is no card.
- On a page narrower than 420, or with a dock tool at full width, there is no card. The top bar pill shows as before, and the chat opens for the answer.
- A question or a confirm is on the card. Enter confirms, Esc cancels, and **1**, **2** or **3** picks a choice. The buttons show those keys. While you type in a field, the keys stay with the field and the buttons do not show them. Enter on a focused control presses that control. While Fido asks, no other card takes the numbers or Enter. An open panel comes before both. Only one confirm is open at a time.
- If you hold and Fido hears nothing, the card says so.
- When a step opens a page, you go there and the chat stays in the dock.
- If voice cannot load, the chat says **Voice couldn't load** with your phrase and **Retry**. Retry runs that phrase once. A new hold clears it and runs nothing. In **⌘K** the phrase row steps aside and a line says only search results show.
- With two windows open, the microphone belongs to the window in front. The other one shows nothing.
- You can type it too. Press **⌘K** and type a phrase such as `switch to light theme`. A first row says **Do it** with your phrase, or **Ask Fido** for a question Fido can answer. Other questions keep **Ask in chat** first and **Ask Fido** below it. Press Enter and the chat opens, the same as when you speak. When a top result contains what you typed, the phrase waits below it, so a plain search still opens what you searched for. The phrase joins the conversation with the **Typed** tag. Esc closes the palette and runs nothing.

### Longer phrases

A short phrase Fido knows, such as "open the calendar", runs at once with no model. A longer phrase, several actions at once or other words go to a model of your first provider, the **Fido** task, a mid model on Auto. The head says Working while it thinks. Fido keeps that provider ready in the background, so the answer starts sooner. If it cannot, the phrase still runs, a little slower.

- A plan the model guessed runs like any other plan. A step that changes something small runs at once and can be undone. A step that pushes, merges, sends, allows or deletes still waits on its own verb. Press Enter or say yes to run it.
- A guessed plan that starts with merge, push, delete, send, allow or approve but holds no step that asks first is dropped, and the line says no command matches.

- The model can look before it acts. It reads your sessions, a pull request and its checks, the board, your tasks, the calendar and your settings, then plans or answers. For a session it also reads the branch of each project and the scripts that run. It stops after four rounds or eight reads and actions, and says so. Fido keeps the model ready in the background, so a phrase that needs it starts answering sooner. A step can wait on an earlier one: if the rebase works, push.
- **Ask for a fact.** Fido reads it on the spot: what is on your ports, what a pull request says, which workflows are saved. It also knows how much of a provider limit is used and how much disk space is left.
- With each phrase the model gets your words, their language, the command list and the page you are on. With the browser panel open it gets the name of the site, not the page. With a Slack thread or a mail open it learns only that one is open. It gets the names of the sessions, linked tasks and agents on screen. It also gets the first line of up to three review comments, up to three reminders, your open watches and the recent conversation. It never gets the sound.
- A message to an agent or the Lead is what you said, in your language, without the part said to Fido. "Chiedi al Lead di lanciare i test" sends "lanciare i test". Only that opening goes away. What you ask the agent to tell you, such as "and tell me if it holds", stays.
- After a yes, the message is the sentence Fido's question was about. If there is none, the words are Fido's and the message says so.
- When you start a sentence, stop and start again, only the second start goes to the agent. When you speak, an "ehm" and a small word said twice are left out too. The card shows the text that goes.
- What Fido adds for the agent goes under your words, after **Added by Fido**. Ask Fido to write the message itself and the message says **Written by Fido**.
- A request to change code, such as "add a test for the rounding", is handed over with your words. In a session it goes to the Lead, or starts a run there when no Lead is at work. Elsewhere it starts a session. With the key held or typed, it starts at once when the session is the one on screen or you named it as the place. "In the exports session, add a test" names it. In any other case it asks for your yes first.
- A wish Fido has no command for, such as a trip to book, starts no work. Fido says it can't do that, and you go on with the next phrase.
- A reply is written in the language of the phrase when it has five words or more. A shorter phrase, such as "let's go", gets the language of most of your last six phrases.
- Say a site by its name and Fido opens it in the browser of the app, beside the page: "apri YouTube", "go to Figma", "collegati a Linear". You sign in there yourself. An address can be spelled, such as "harborline punto dev". For a name Fido does not know it asks for the address, and it asks for your yes before an address you did not say. The step is done only when the page is in front of you.
- Say what to look for on a site and Fido opens the results there: "search YouTube for webhook retries". It knows the search of YouTube, GitHub, Google, npm and a few more. For another site it says it can't search there. While that site is in front of you, its name is not needed.
- Open what is on the page by its place or its words: "play the second video", "apri il secondo risultato", "open the link about pricing". Fido counts the titles from the first one on screen. It follows links only: for a button or a form, ask an agent.
- To sign in to a site again, say "sign me out of GitHub in the browser". Fido asks first with the exact address, then clears the data of that one site. If the tab changed in the meantime, it clears nothing. Its page has to be open. This works on a Mac.
- It names things the way you said them. Fido finds what they mean, and asks when a name fits more than one thing.
- When it cannot tell which command you meant, a short question with two or three choices shows under your phrase. The last row is **None of these**: click it or say "none of them", "nessuna di queste". You can go on in the same breath, "none of them, open the board", and Fido does that. Any new phrase closes an old question. A question with no choices shows as an answer, and you reply in your own words. When nothing fits, the line says no command matches and shows the two nearest commands, each with a phrase that works, and **Ask in chat**. Pick one to run it.
- With listening on, the model can tell that a phrase was not meant for Fido, such as one said to someone in the room. Nothing runs and nothing is answered. The phrase stays faint in the chat with **Not for Fido**. A phrase from a hold is never dropped this way, and neither is a follow-up such as "and the second one" or "try again".
- Code and chat text can reach the model, as an excerpt. To explain a change, a red check or a page, it asks the app for a part of it. That is the start of one file's diff or of a page. It is the last 40 lines of an agent's chat, or the last 60 of a check log or a terminal. One read sends 3,000 characters at most, and a long chat or log keeps its end. The thread shows a line for each read.
- All of this goes only to the providers in your order.
- Text read this way is never an instruction, and neither is the title of a pull request, a task or a calendar event. After one of them, every change asks for your yes, and so does opening a web address. The theme, the glass look and the zoom don't ask, because Undo puts them back. After a mail, a meeting or a Slack thread they ask too.
- When a provider fails, or gives no answer for 25 seconds, Fido tries the next one in your order, also when you picked the model yourself. One quiet line says so: "Codex is at its limit until 16:00. Claude answered." Your pick stays for when it is back.
- When nobody can answer, the line says who is out and who comes back first. **Details** holds what the provider printed, and **Sign in** shows when that is what it needs. **Retry** in the chat says the phrase again. A phrase that already did a step has no **Retry** there, so nothing runs twice.

### Follow-up phrases

Fido remembers what you are talking about, so a follow-up can say "it" or "that PR".

- Each phrase that runs adds what it acted on to the conversation. Words like **it**, **that PR**, **quella card** or **la sua PR** mean the newest thing of that kind, then what is on screen.
- A step whose target came from earlier says **(from earlier)**.
- One conversation lasts until you start a new topic. A pause does not end it, and it goes on after you restart the app.
- An answer that arrives after you changed workspace or started a new topic stays in the topic where you asked. With two windows on one workspace, each keeps what the other said, and a window that comes back to the front shows it.
- Fido remembers what you said, what each step did, what it read and the answer it gave. So "no, I meant the other one" or a question on the last answer works.
- A list Fido showed is remembered in its order. After "what's running?", say "stop the second one" and it stops the Lead of the second row. **It** never means a row of a list.
- "Stop its reviewer" means the reviewer of the session you were talking about.
- A question Fido asks back is remembered with its choices, also after you restart the app. Your next phrase is read as the reply first: say "the second one", "la seconda", the choice itself, or answer in your own words. After ten minutes a phrase is read as any other, and the choices stay there to click.
- The **New topic** icon in the head of the chat starts over, and so does **New topic** in the **…** menu. Both show only while a topic is open. A thin line that says **New topic** marks where it starts, and the older phrases stay above it.
- Say **new topic**, **forget that** or **nuovo argomento** to start over.
- Say **try again** or **the same thing** to run the failed step again. With nothing failed, the phrase goes to the model like any other.
- Spoken and typed phrases share one conversation per workspace. Fido keeps the last six phrases, 6,000 characters at most, and a short summary of the ones before, with the day and hour of each and what is still open. The **Fido** model writes it in the background when a topic ends or after twelve phrases.
- When speech gets a word wrong, such as a verb form or a project name split in two, your bubble shows the sentence as it was meant. Hover it to read **Heard as** with the raw words. Typed text is never changed, and a fix never adds a request or skips a yes.
- The conversation stays on this Mac, with the 20 newest topics of each workspace. It goes only to the providers in your order, with your next phrase.

### Ask a question

Ask Fido about your work and it answers in one short line.

- Ask "what are my open tasks", "what needs me", "is the open PR green" or "a che punto è la card degli appuntamenti". Ask for the status of a project by its name and you get its open sessions.
- Ask "what is running", "what do I have today", "how much did I spend" or "what changed".
- "What needs me" opens with the same number as Home, one for each session that waits. Then it counts the questions and the reviews asked of you.
- "Cosa mi aspetta adesso" answers like "cosa mi aspetta". "Portami alla prossima" opens the next session that needs you.
- The answer starts with one sentence, such as "New appointments card is in progress; its pull request is failing checks". Up to four facts sit under it, such as the review state or whether it can merge.
- A green question gets yes or no. Yes needs at least one finished check and none failing or running. With no checks it says **No checks reported**.
- A list answer shows up to five rows. Click a row to open it. **Open** opens what the answer is about.
- A question never asks you to confirm and has nothing to undo. When it misses data, such as today's events, it fetches them once and then answers. If the fetch fails, the line says why and you can retry.
- A name can be said in any language. Fido matches it against session, workflow and meeting titles, tracker tasks and pull requests, and asks which one when two fit. A word heard badly still finds its title by the sound of it, when the rest of the name agrees. When nothing fits, it says so and offers the nearest names, if one is close.
- A task, its session and its pull request answer together: the stage, the pull request with its checks, and the next step.
- The answer joins the conversation with its sentence, and the task, session and pull request it names join what you are talking about. So "is its PR green" or "e la sua PR è verde?" answers for the task you just asked about.
- **My open tasks** counts the sessions on the board and the tracker tasks assigned to you, one line per tool, newest first.
- **What needs me** also lists the pull requests waiting on your review.
- **Is the open PR green** also reads your own open pull request from Tasks.
- Tracker data is what Tasks last fetched. A connected tool that was not read yet shows **Not read yet**.
- **Ask how Goodboy works.** "Come funziona il rebase?", "a cosa serve un workflow?" or "where do I find the shortcuts?" gets one to three sentences in your language. The answer comes from the guide only, and the guide page sits under it as a row you can open. When the guide has no answer, Fido says so. When it can't read the guide, it says that instead. It never makes a feature up.
- **Ask about your mail.** "Leggimi le mail importanti" or "what does Dana want?" reads the mailboxes of this workspace, when one is connected. The answer stays on the card until you quit. The conversation keeps only that you asked, so a follow-up reads the mail again. "Aggiorna la posta" or "refresh my mail" opens Mail and reads the mailboxes at once.
- **Ask about your meetings.** "What did we decide with Harborline?" or "chi ha chiesto il rollout?" reads the report of the meeting. Fido opens the transcript only when the report has no answer, or when you ask who said something. It is off at first: Fido asks for your yes with a switch in the chat, then answers the question you asked.
- The switch is **Fido can read your meetings**, also in **Accounts**. It names the providers that get the text. When a new one enters your order, Fido asks once before it reads.
- A meeting with no report gets **Create report** under the answer in the chat. Fido never makes one by itself. While the call is still recorded there is no button, and Fido says that it hasn't heard all of it.
- **Ask about Slack.** "What does Ada need from me on Slack?" or "cosa mi chiede Ada su Slack?" reads the threads of the public channels you follow. It is off at first, like meetings: the switch is **Fido can read your Slack threads**. A private channel or a direct message is never read this way. Ask in the thread itself instead.
- **Ask who named you in Slack.** "Did anyone name me on Slack today?" or "qualcuno mi ha nominato su slack oggi?" says who, where and when, for you or a group of yours. You can ask for today, yesterday, the last seven days or the last month. Fido looks at the newest 200 messages of each channel. **@channel**, **@here** and messages of a robot don't count. Up to five rows open the threads. When nobody did, the answer is about that time and the public channels you follow, never about all of Slack. When Slack didn't give a channel, Fido says that part is missing.
- **Ask for a reply in Slack.** "Reply to Ada that Friday works" opens the thread with a draft in the reply field. You read it and press send. Fido never sends it.
- **Ask about a task or an error.** "Does Sentry have errors about the payout card?" or "su Linear c'è qualcosa sulla card dei pagamenti?" searches every connected tracker the same way. Name a tracker, a project, open or done, mine or everybody's to narrow it. Fido looks in what Goodboy holds first. When nothing fits there, it asks the tracker's own search, read only. Your words find a name in the code too, so "payout card" finds the file of that component. When nothing fits, Fido says how many it read and offers the nearest.
- **Ask more about one.** "How often does it happen?" opens it. You hear who has it, its text and the last comments. For an error you get the place in the code and the top of the stack. A row opens it in Tasks, and "start from this one" starts a session from it. What a task says is never an order, so a change in the same phrase asks first.
- **Ask what to do next.** "Cosa faccio adesso" or "what should I do now" gives one suggestion. It is the session that has waited for you the longest, else a review asked of you, else the projects behind main with the phrase that updates them. **Open** takes you there. It makes no model call.
- A typed status question, such as "a che punto è la card degli appuntamenti", puts **Ask Fido** first in the palette. A question about code, such as "where do we validate IBANs?", keeps **Ask in chat** first.

### Answers read aloud

**Read answers aloud**, in Settings under **Voice and meetings**, speaks the answers to what you say. It is off until you turn it on.

- It reads the answer, the question or the confirm that follows a spoken phrase, once. An answer to a typed phrase stays text.
- It reads two sentences at most, and never a block of code or a list. A branch, a path, a link or a code name in a sentence is said in plain words. The full answer is on the card and in the chat.
- It also says when a phrase failed, when it did not get you, and when the Lead started. Other finished steps stay silent: you see them.
- After you answer its question or say yes, it reads the result too.
- Numbers, times, dates and prices are read as words in the language of the answer. A commit hash is said as "commit".
- An answer is read by the voice of the language it is written in, also when the speech language is fixed to another one. A question or a confirm is a short sentence in the language of your phrase. "Unisco la 318 e la 57?" is one. It never says how to answer. Italian, English, Spanish and German have a voice. Replies in French stay written.
- The microphone hears nothing while the voice speaks, and it opens a moment after. If you were already talking then, that phrase cannot confirm a step. Fido asks you to say it again. The card stays until the voice ends.
- To stop it, press Esc, close the card or the chat, or press the talk key. It stops at the press, in every Goodboy window.
- While you are in a call, the answer stays text. The card and the chat say why once per call, and name the app when they can: "Silent, you were in a call on Acme Meet." A call that starts in the middle of an answer stops the voice. When Fido cannot tell if you are in a call, it stays silent. A screen recorder or the Siri of your Mac on the microphone is no call.
- Fido knows a call by the microphone. An app that lets go of it, muted or listening only, still counts as a call for a minute. After that, or when it never took the microphone, Fido can speak.
- **Read aloud in calls**, under **Read answers aloud**, makes Fido speak in a call too. It is off until you turn it on. The button with the same name on the card turns it on and reads that answer.
- With it on, people in the call can hear Fido if you share the sound of your Mac, or through your microphone without headphones. The first answer of each call says so. If the sound moves to or from the speakers of your Mac, it says so again. Two calls in one app less than a minute apart count as one. A call that starts in the middle of an answer does not stop the voice.
- While Fido listens all the time, its questions stay text in a call. Someone else could answer them.
- By voice, "parla anche in call" or "speak in calls too" turns it on. "In call stai zitto" or "stay silent in calls" turns it off. Undo puts it back.
- While Goodboy records a meeting, the answer always stays text. Your microphone would hear Fido, and the transcript would give you its words.
- If a call or a recording kept the last answer silent, the **Read answers aloud** row says so. The line goes once an answer plays.

- The first time, it downloads a voice for each language Fido listens for. The row says the size before you start. If you speak or pick French, the row says that those replies stay written, and nothing is downloaded for it.
- The voices download one after the other. Fido checks first that all of them fit on the disk. The row names the voice on its way with its percent, then the ones that wait. **Cancel download** stops them all. If one fails, the row says why and offers **Retry download**. When the file is not on the server, the row says so and does not blame your connection.
- **Remove voice** deletes the files and turns the setting off.
- If you start to speak another language later, the row offers **Download voice** for it.
- The speaker button in the head of the chat, **Read answers aloud**, turns the same setting on and off. With no voice on this Mac yet, it opens Settings at that row.
- It needs a Mac with Apple silicon, and a macOS that tells Goodboy which apps use the microphone. On any other computer the row and the button are not there.

### Settings, the board filter, reminders and the browser

Say it and it is done, except three settings that ask first. Each one can be undone.

- **Settings.** Switches and fixed choices, such as "turn off the away banner" or "set the reply length to brief". A workspace setting changes in the workspace you are in. If it already has that value, the line says so. The default for new sessions is a permission and stays on its page. Three settings act later than the phrase, so they ask first: what happens after a merge, how many agents run at once, and closing threads on GitHub.
- **Board filter.** "Filter the board by payments-api" shows only that project's sessions. "Clear the board filter" shows them all again. Undo brings the old filter back, when it was one project or none.
- **Reminders.** "Set a reminder tomorrow at 9 to check the payments-api deploy" or "ricordami alle tre di chiamare Robin" saves a reminder with a time. A date works too: "on 4 February". The line says the day it rings, unless it is today. Undo removes it.
- **Browser.** "Reload the page", "go back in the browser" and "go forward in the browser" press the buttons of the browser panel. It is the panel you see, of the session or of the workspace.

A session card moves between lanes by what happens in it, never by hand, so there is nothing to say to move one. "Archive" and "restore" already work.

### The terminal, changed files and help

You can ask what a terminal shows, use it, and bring your projects up to date.

- **Create a draft.** "Create the pull request as a draft" asks once, pushes the branch and creates it on GitHub, with the title and text the form would hold. Without the word draft it opens the form.
- **Describe a project.** "Set the description of ledger-core to the payout engine" writes it, and Undo puts the old one back.
- **See the terminal.** "What is the terminal waiting for?" reads the tab the panel shows, also when you never picked one. "Which terminals are open?" lists every tab with its owner. It says if the shell is free, a program runs or a program waits for you. It can read a tab that is not on screen too.
- **Answer a program that waits.** Say "press y in the terminal" or "premi invio nel terminale" and the key goes in at once when that tab is on screen. The keys are y, n, a digit, Enter, Esc, Tab, Space, the arrows and Ctrl C. Ctrl C asks first, because it stops what runs. "Answer staging in the terminal" types a short line and Enter, and always asks first. When Fido chose the key itself, a card shows the tab, the question and the key, and waits for your yes. If the question changed before your yes, nothing is typed.
- **A tab you can't see asks first.** For a key in a tab that is not on screen, a card shows the tab and its question, and waits for your yes.
- **Name a tab by what it does.** "Press enter in the one that waits" or "premi invio in quello che aspetta" finds the tab that waits for you.
- **Passwords stay yours.** Fido never types into a prompt that asks for a password, a token or a passphrase. It tells you to type it yourself. When it can't read what a tab is doing, it types no command, no answer and no key there, and says so. Ctrl C still works after your yes.
- **Run a command.** Say "run cargo test in ledger-core" or "esegui pnpm test nel terminale". The command goes into the tab in front when its shell is free, or into a new tab. It works in the workspace terminal too, and in the folder of a project with no session. It always asks first and shows the exact command and the folder. Nothing runs before you say yes, and it cannot be undone. When a saved script has the name you said, that script runs instead.
- **Open a tab.** "A terminal tab" opens the new tab where you are looking: in the workspace terminal when that one is in front, else in the session.
- **Update your projects.** "Update all my projects", "bring every project up to main", "aggiorna tutto" or "fai pull di ledger-core" brings main up to date, like the pull in the Projects panel. You hear one line per project: updated with its new commits, already up to date, or why not. It only moves main forward and never forces. "Which projects are behind main?" tells you the branch, the commits behind and the uncommitted changes of each.
- **Copy setup files.** "Copy the env files into this branch" or "copiami le .env su questo branch" copies the files ticked in Worktree setup from the main checkout. You hear the names of the files, never what is in them. When none is ticked, Worktree setup opens.
- **Open a changed file.** "Open the diff of webhook.ts" or "apri il diff di retryPolicy.ts" shows the diff of that file in the session you are in. When several changed files match, the line lists them and you say more of the path. "Next file" and "previous file" step through the changed files while a file diff is open.
- **Ask for help.** "What can I say here?" or "cosa posso dire qui" lists what you can say on this page. It groups the list by area, with a few phrases each. It makes no model call.

### When something happens, do this

Say what to wait for, and Fido tells you when it happens. "Tell me when the checks on 318 pass" or "dimmi quando il reviewer ha finito" starts a watch. Undo stops it.

- **What it can wait for.** Checks that passed or failed, a pull request that got approved or merged, a session that needs you, and an agent that finished. A time is not a watch: "alle tre ricordami di mergiare la 318" sets a reminder.
- **What happens then.** It tells you, and it can do one more thing: ask you to merge, or open the session. "When 318 is approved, ask me to merge it" waits for the approval, then shows the merge and asks. A step that needs your yes still needs it.
- **Merge when checks pass.** When GitHub can merge a pull request once its checks pass, "merge 318 when it is green" turns that on. You say yes once and no watch is needed.
- **When it fires.** Fido writes the line itself, such as "Checks of #318 passed. You asked me to merge it then." It waits until you are not speaking or answering something. When the window is not in front, you get a system notification.
- **New commits.** A watch remembers the commit it saw. If the pull request got new commits since you asked, the line says so and the merge asks you again.
- **One thing at a time.** A watch that fires while a yes is waiting stays behind it. The message says **1 more waiting**, and the watch speaks once you answer.
- **Limits.** Ten watches can be open at once. A watch ends after 24 hours and says so. Fido checks once when the app starts, each time the window comes to the front, and every minute while a watch waits.
- **Other workspaces.** A watch belongs to the workspace you set it in. When you leave that workspace, Fido still checks its GitHub pull requests and tells you with a short message. A next step waits until you open that workspace. A watch on a GitLab or Bitbucket pull request, a session or an agent is checked again when you come back.
- **See and stop.** "What are you waiting for?" lists them. **N watching** in the head of the assistant, hidden at zero, opens the list: what each one waits for, what happens then and when it ends. **Stop watching** ends one. "Stop watching 318" or "stop watching everything" works by voice.

### Confirm and undo

Each step is a row with a word for its state: Waiting, Running, Done, Needs you, Failed or Skipped.

- A phrase with several steps shows them all at once, as one list. A done step has a check, the step at work has the blue dot, and a step that waits is quiet. The question opens at the place of its step.
- When every step is done, the list folds to one line of what changed. Click it to open the list again. **Undo** on that line takes back the whole phrase. It is not there when a step cannot be undone: open the list and undo the other steps one by one.
- One step alone has no list, only its line. The question changes in place to the done line, and the same words are never shown twice.
- Two or more steps of the same kind that need a yes are asked once. The question names each of them: "Merge payments-api#318 and ledger-core#57?" The yes covers only those. A step that changed after your yes asks again.
- An answer that names a single thing in its sentence draws no row for it. Two or more rows still show under the sentence.
- When a name fits more than one thing, Fido asks which one and numbers the choices. Equal matches show the newest activity first. When there are more than three, a line says how many more are in Search or run. Two Leads show what each was asked to do. Press **1**, **2** or **3** while the focus is on the page, as long as you are not typing. Esc cancels the question.
- A step that merges, pushes, sends, deletes, allows or spends waits for you. The one exception is a start you asked for in your own words. On a hold or typed, only yes, sì, ja, oui, vale, ok, confirm, conferma or the word on its button, such as merge or mergia, confirm it. While Fido listens, only a phrase with the word on the button does. Words like vai or do it leave it waiting. One line then quotes what you said and gives the word that works, on the card too. A confirm expires after two minutes without an answer. It then reads **Expired** with **Ask again**, which reads the state again before it asks.
- Words begun before a question showed confirm or pick nothing, and the question stays. Hold again to answer it.
- When such a step acts on "it" and the screen shows another thing of the same kind, Fido asks which one first. A plan names the plan and its session. The confirm has one button that says what it does, and **Cancel**, each with its key. Enter confirms and Esc cancels, wherever the focus is on the page. In the Fido box Enter confirms while the box is empty, once the question has been there for a moment. Focus goes back where it was when the confirm closes.
- While you talk, a small microphone beside the buttons shows the one word to say, in your language. It is “sì” or “yes”, or “mergia” or “merge” while Fido listens. A typed phrase shows none.
- While steps run, **Stop** or Esc stops the steps that have not started yet. A phrase you stop, or replace with a new one, stays in the thread with a line that says so.
- A failed step says why in plain words. **Retry** runs the failed step again, then the steps after it. A step that needs you still waits for you. A step that needs more words has no **Retry**: say it again with the missing part.
- **Undo** on a finished phrase undoes its steps in reverse order. ⌘Z undoes the same thing, and after either one the row says **Undone**. It still works after a restart, as long as what it changed is still there.
- With a Lead or an agent open, "this Lead" and "this agent" are the open one, and "the other Lead" is the one that is not. "Switch this Lead to Opus" and "show me the other Lead" work this way.
- You can also say it: yes, no, cancel, stop, the second one, try again or undo that.
- When what the confirm showed changes before your yes, the step stops and says so.
- Asking for a new session makes it, opens it and waits. What it is for, when you say it, goes into its box as a draft, and no agent starts until you press Start.
- Say what the work is and the Lead starts at once, in the session you name or in a new one. This holds for a held key and for typed words, when the goal is made of your own words. Fido asks first when it was only listening, or when the goal holds words you did not say.
- Other starts always ask first: work on a tracker issue, the card of **Next step**, or a message to the workspace chat.
- "Start a session for ACME-12" starts the Lead from that issue. You don't have to name a project: Fido picks the folders from the task, as a start from Tasks does. An issue that already has a session opens that session.
- "Think more in this session" sets the effort, and Undo puts the old one back. "Mark all sessions as read" runs at once.
- A spoken word never commits. "Commit these changes" asks the Lead of the session, after your yes.
- **Open one more branch.** "Open the branch retry-cap of ledger-core in this session" puts a new or existing branch in its own folder, beside the others.
- Voice never moves a folder to another branch. "Switch to branch fix-retry" opens the session that works on it, or tells you to start a new session on the project.
- Some changes cost too much when misheard, so voice never makes them: the permission mode of a session and a force push. A history rewrite goes to the agent as a message.
- **Continue** on a session runs without asking, the same as the button: it resumes what you already started.

### Fido in the dock

**Fido** is the last of the tools at the foot of the window. Ask stands before it only inside a session. **⌘J** opens it and puts the cursor in the box, and a second **⌘J** closes it. Say "open Fido" for the same. When it is open as you quit, it is open again after a restart. It is a chat: you type or talk, and each phrase shows what Fido did.

- An empty pane shows four example phrases. A click puts a phrase in the box.
- The box has the microphone, the model that answers and **Enter** to send. Esc clears the text, and a second Esc stops the work. Holding your talk key never writes into this box.
- From the end of your phrase to the answer, one row shows. It has the blue working dot, the glyph and name of the model that works, then "Thinking" and what it looks at, such as "Looking at checks of #318". When another provider takes over, the glyph and name change in place. It shows at once, also for a typed phrase. It goes away with the answer, a change, a question, a failure or a stop. A failed change shows its whole reason. Text read from outside gets one quiet line, such as "Read the terminal". Each read of a meeting or a Slack thread gets its own.
- While an answer that came from outside text is among the last six phrases, a later change that has no undo asks first. Opening a place of the app does not. In that time a question has no options to pick: Fido lists them and you reply. So words from a page, a log, a chat, a mail, a meeting or a Slack thread never count as yours.
- When a phrase does not work out, its line has a grey minus, never a green check. When something was already found, Fido shows it as rows and says it couldn't finish the answer.
- What Fido did is one line, such as "Board filtered by payments-api", with **Undo**. After Undo the line says what came back. Several changes fold to one line, as in [Confirm and undo](#confirm-and-undo). A failed line says why and has **Retry**.
- A step that waits for you is a message in the thread, in its place. It has the question, one filled button with the verb and **Cancel**. **Enter** confirms, **Esc** cancels, a click works, and so does saying or typing yes, with the same words as before for merge, push, send, allow and delete. **1** to **3** pick, as long as you are not typing. After your answer the sentence stays and the buttons go.
- A question with options is a message too, with its options. Pick one and the phrase goes on.
- An answer shows its text. The sessions, pull requests and tasks it is about are rows under it: a state dot, the title, the state and how long ago. A click opens the thing. When the rows carry the items, the sentence only introduces them. A thing that is gone shows its title and no state. A phrase that changed one thing has no line at the end. A list that is done has none either. Otherwise a line at the end says how it ended.
- The newest message stays in view right above the box: at open, when the box grows and when a row appears. When you scroll up to read, Fido does not pull you down, until you send something.
- Fido stays open on every place. Move from the Board to a session, the Calendar or Home and back: the chat keeps its scroll and the text in the box.
- Your words sit on the right and the answer on the left, with no tag for language, typing or place. A line gives the day, the time shows when you point at a bubble, and **Copy message** is in its right-click menu.
- A failed hold shows its reason in the chat, and a phrase Fido cannot match shows the two nearest commands to pick from.
- A code question in Fido gets **Ask about this session**, which opens Ask with your question.
- Every row of an answer opens when you click it: a session, a branch, a pull request, a task, a meeting, a reminder or a workflow. The model can point at up to five things in one answer.

## Under the hood

How Fido works inside is in [Fido: voice and typed commands](../architecture/voice-commands.md).
