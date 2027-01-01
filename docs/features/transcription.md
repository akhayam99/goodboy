# Transcription

Turn a call into text on your own Mac, with a speech model that downloads once.

Transcription runs on macOS.

### The speech model

Goodboy downloads the speech model once, in the background, the first time it starts after the install. You click nothing and nothing asks you. The model lives in your Goodboy folder and not in the app, so updates stay small.

A second model, about 27 MB, comes down the same way. It tells the voices on a call apart. Without it the call stays **Call**.

A quiet line shows the progress on the meeting page and in Settings, under **Meetings**. It says the percent and the size. Settings adds **Cancel download**, which deletes what was fetched so far. Goodboy tries again the next time it starts.

The **Meetings** part of Settings always shows the speech model. When it is ready, the row says so with the model name and its size on disk. After a cancelled download it offers **Start download**, which runs the same download as **Retry download**.

A download that stops picks up where it left off. After three tries the line says what went wrong and offers **Retry download**. When the disk is too full, the line says so before anything is fetched.

Goodboy checks the model against a fixed checksum after the download and again when the file changes. A damaged file is deleted. The line then says **Speech engine stopped**, and **Retry download** fetches the model again.

### The speech engine

The engine runs on this Mac, in a separate process, so a crash in it never ends a recording. If it stops, Goodboy starts it again and decodes the window of speech it was on. If it stops twice in a row, that window is skipped and the recording goes on.

The same engine hears short spoken commands. A command keeps words a call would drop, such as "stop" or "yes". It goes ahead of the windows waiting in line and never cuts one short. Its language comes from your choice or from the phrase. Auto picks among Italian, English and any other language you chose once and spoke.

On Auto, Goodboy never starts in English. It keeps the language you spoke last, also after a restart, and changes it only after two clear phrases in another one. When it is not sure, it reads the phrase in the two likeliest languages and keeps the text with more command words of its own language. A phrase in Italian with English words, such as "mergia la pull request", stays Italian.

Goodboy loads the model when you open the Fido pane, or press the talk key. Opening the app loads nothing. A command the model starts to repeat is read again without your names, and the clean reading wins.

The call is never sent anywhere to be turned into text. The only network calls are the two model downloads.

### What it writes

Your microphone and the call are decoded apart, in windows of up to 30 seconds. Each window ends in a pause, so a sentence is not cut in two. Inside a window the speech is cut at the pauses, with a little overlap. A channel with no voice makes no lines, even after ten silent minutes. A steady noise such as a fan makes no lines either. Goodboy drops a line the model repeats.

The transcript reads in the order the lines were said, even though each channel is written as it finishes. On a tie, **You** comes before **Call**. A call you paused and resumed keeps its parts in the order they were recorded.

When the call comes out of your speakers and your microphone hears it, the echo isn't written a second time. A line of yours that repeats the call at the same moment isn't written twice. Your own words stay, and a short reply such as "okay" or "sounds good" is never dropped.

On Auto, Goodboy picks the language from the last 30 seconds of speech, for your microphone and for the call apart. It keeps the language until the next meeting and changes it only when the speech clearly moves to another one. A short reply such as "okay" never decides it, and silence, music and noise never do. If a meeting is always in one language, pick it with **Calls are in**, in Settings under **Meetings**. The choice stays after a restart. Goodboy saves the language with the transcript.

### Who said what

When a meeting ends, Goodboy can tell the voices on the call apart and label them Speaker A, Speaker B and so on. The match runs once the call is over, so the labels show a moment after you stop. **You** means your own voice and nothing else. If the match fails or the call is too short, the lines stay **Call**. A call you paused and resumed stays **Call**.

A voice on your microphone that is clearly not yours, such as a colleague next to you, can be **Room**. This is off for now. Goodboy turns it on only once the voice model is measured on real calls. Until then every microphone line stays **You**.

When it is on, Goodboy needs about 20 seconds of your voice. Your voice must also run at least one and a half times as long as the next voice on the microphone. Otherwise every microphone line stays **You**. A colleague who talks far more than you can be taken for you.

A line under 2 seconds is never **Room**, and a voice that speaks for under 6 seconds in all stays **You**. You can't pick a name for **Room**.

Every Speaker label is marked automatic on the meeting page. A note above the transcript says the match can be wrong, and the copied Markdown carries it too. The note shows when a call line was labelled. Goodboy compares voices in memory during one run and throws them away, so nothing about a voice is stored.

Goodboy splits a line that holds two voices where the speaker changes. Each part takes its words in proportion to its time.

Click a label and choose **Name this speaker**. The picker lists the people invited to the event, with **Someone else** to type a name. **Undo** puts the earlier label back. A name belongs to one meeting only.

### When it ends

A transcript ends by itself, so a call that ran late doesn't keep writing. Stop on the chip works at any time, and Goodboy keeps the text.

Four clocks run, and the first to run out wins. Before it ends, the chip becomes a card that counts down and says why, with **Keep going** and **Stop transcript**. When you paused it yourself, the card shows **Resume transcript** instead of **Keep going**.

- **The event ends.** Ten minutes after the end the transcript stops, and the card counts the last minute. While people still talk, or a call app known to Goodboy still holds the call, it doesn't stop there. A transcript you start after that point stops after 20 minutes with nothing written.
- **The next call starts.** The card says the next call started and the transcript stops 30 seconds later, so the next call gets its own transcript. A call with no event watches for the next calendar call from the moment it started. A call you declined is never the next call.
- **Nothing is written for 20 minutes.** The card says it, and the transcript stops two minutes later. Music with words can keep it going, so the event end, plus an hour, stays the limit.

- **A call with no event** stops four hours after it started, with two minutes of warning.
- **You leave the call.** Today this ends nothing, as the next section tells.

A window reload drops an event deadline that has already passed, so a reload never stops a call at once.

**Keep going** cancels the cut that is coming. The same cut can come back ten minutes later, with its own warning.

### When you leave the call

Today leaving a call doesn't pause or stop the transcript, in any app. Use pause or stop on the chip. The time limits above still end a call.

Goodboy follows a leave only for an app it measures, and no app is measured yet. For such an app it pauses the transcript 15 seconds after you leave. The chip says **You left the call** and **Stops in 2:00**. The cross on that card gives the paused pill back, with resume and stop. If you come back inside the two minutes, it resumes by itself. If you don't, it stops and saves the text, as **Stop transcript** does. **Keep going** resumes now and ignores the leave for ten minutes.

After the two minutes a call that starts is a new call. It gets its own offer, and the old text never grows with it.

A transcript you paused yourself is never resumed by a rejoin. If another call app starts after you left, the paused transcript stops at once. Some apps only pause: the card says **You left the call** and **Paused.** and waits for **Keep going** or **Stop transcript**. After the two minutes it still captures nothing, and the next call you start is offered as a new one.

After your Mac wakes from sleep with the app gone, a live transcript is paused first and gets the two minutes, with **Keep going** on screen. Goodboy ends a paused one at once only when two reads five seconds apart both say you are gone. A transcript you paused yourself, and an app that only pauses, are never ended this way.

Turning call detection off, or a model state that flickers, never counts as leaving the call.

A second part of the same meeting, started after a stop, continues the times of the first part, so the lines never overlap. Time spent paused counts too: after a rejoin, the lines carry the minutes you were away.

### Where it works

Transcription works on a Mac with Apple silicon. Every other system doesn't offer it, and the line says why.

A call needs no calendar event. When Goodboy hears a call in an app or a browser it knows, the call chip says so and offers **Transcribe call**. The first transcript ever shows the message for the others first, and starts when you press **Start transcribing**. After that, **Transcribe call** starts at once. Hearing a call captures nothing: Goodboy reads which apps use sound, never the sound.

## Under the hood

How a call is recorded and turned into text is in [Meeting recorder](../architecture/meeting-recorder.md).
