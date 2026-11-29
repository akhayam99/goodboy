# Meeting report

Turn the transcript of a call into a short report, with its decisions and actions, in one request that you start.

### Prepare report

**Prepare report** sits on the Report tab and on the card of a meeting that has a transcript. Home never offers it. Both places show the same line before you click. It says how many words it sends and that a copy may remain in the history of your provider. **Show what is sent** opens the exact text.

The request goes to Claude and only to Claude, as one question with no tools. It gets no folder to read and no chat row is created. Claude runs without keeping the session on disk. Another provider has no mode like that. Without Claude connected, the click says so and sends nothing.

The transcript travels as quoted text. A line in a call may tell the model to read a file. It is only a line of the call, because the request has no tool to act on it.

### Long calls

A call longer than one request holds is cut by time, each part gets its own answer, and the answers are joined in order. The report then shows the real number of words that were sent. It never shows an estimate.

### When it fails

A failed request shows **Report failed** and the reason, for example that you are signed out or out of quota. An answer that is not a report is refused, and nothing partial is shown. The old report stays until a new one lands, and then it is replaced. If you delete the meeting while a report is running, the late answer is dropped.

### Actions

Each action in the report can become a todo linked to the meeting, or a session. **Start session** shows the session brief before anything starts. The brief is that one action line and nothing else: no transcript and no meeting title. If saving fails, the action stays where it is and the error says why. Goodboy never creates an issue from an action.

### Remove lines

On the Transcript tab, **Remove lines** deletes the lines of one voice: a name you gave, the call that has no name, or you. It asks first, and it cannot be undone. The lines go from the transcript and from the next report you prepare. A report you already made keeps its text until you prepare it again. You cannot remove lines while the call is still being transcribed.

## Under the hood

- The call: `meeting_report.rs` runs `meeting_report_run` through `run_side_job` with `tools_disabled`, no read roots, a scratch folder as the working directory, and `--no-session-persistence`. Only the `anthropic` provider is accepted; every other id fails with `no_tool_free_mode`. The transcript travels on stdin. `meeting_report_cancel` kills a run by its id.
- The wrapper: `features/meetings/report/reportPromptOf.ts` quotes the transcript with `untrustedBlock`, see [untrusted-text](../architecture/untrusted-text.md). `reportOutputOf.ts` reads the answer and throws on anything that is not a summary, a list of decisions and a list of actions.
- The words: `reportWordsOf` is the one function behind the line, the disclosure and the stored `words_sent`. `reportPartsOf` cuts by time above 24,000 words and `reportMergeOf` joins the parts.
- The write: `prepareMeetingReport` in `store/slices/meetings/` takes a latest only claim per meeting, re-reads the meeting after the answer, and saves through `saveMeetingReport`, which replaces the row of the meeting.
- The actions: `addMeetingActionTodo` writes a `todo` reminder with the `meeting_id`; `startMeetingActionSession` calls `createSession` with the action line as the goal and `autoRun` off.
- Remove lines: `transcript_lines.rs` deletes the segments of one target in one transaction and refuses while a capture is live. `removeMeetingLines` reloads the open page and the list after it.
- Tests: `prepareMeetingReport.sqlite.test.ts` runs on the real store; `report.test.ts` covers the parts, the merge, the reply reader and the quoting.
