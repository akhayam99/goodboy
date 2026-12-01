# Meeting report

Turn the transcript of a call into a short report, with its decisions and actions, in one request that you start.

### Prepare report

**Prepare report** sits in the head of the meeting page and on the card of a meeting that has a transcript. Home never offers it. The report never starts on its own. Next to the button you pick the agent, with the same picker the start forms use. The choice lasts until you leave the page. The Report tab shows a line before you click. It says how many words it sends. It says too that a copy may remain in the history of your provider. **Show what is sent** opens the exact text.

The request goes to the agent you picked, as one question with no tools. It gets no folder to read and no chat row is created. The picker lists only agents that can run with no tools. Today that is Claude, with its models and effort levels. Another provider has no such mode. If the agent you picked is not connected, the click says so and sends nothing.

The transcript travels as quoted text. A line in a call may tell the model to read a file. It is only a line of the call, because the request has no tool to act on it.

### Long calls

A call longer than one request holds is cut by time, each part gets its own answer, and the answers are joined in order. The report then shows the real number of words that were sent. It never shows an estimate.

### When it fails

A failed request shows **Report failed** and the reason, for example that you are signed out or out of quota. An answer that is not a report is refused, and nothing partial is shown. The old report stays until a new one lands, and then it is replaced. If you delete the meeting while a report is running, the late answer is dropped.

### Actions

Each action in the report can become a todo linked to the meeting, or a session. **Start session** shows the session brief before anything starts. The brief is that one action line and nothing else: no transcript and no meeting title. If saving fails, the action stays where it is and the error says why. Goodboy never creates an issue from an action.

## Under the hood

- The call: `meeting_report.rs` runs `meeting_report_run` through `run_side_job` with `tools_disabled`, no read roots, a scratch folder as the working directory, and `--no-session-persistence`. Only the `anthropic` provider is accepted; every other id fails with `no_tool_free_mode`. The transcript travels on stdin. `meeting_report_cancel` kills a run by its id.
- The wrapper: `features/meetings/report/reportPromptOf.ts` quotes the transcript with `untrustedBlock`, see [untrusted-text](../architecture/untrusted-text.md). `reportOutputOf.ts` reads the answer and throws on anything that is not a summary, a list of decisions and a list of actions.
- The words: `reportWordsOf` is the one function behind the line, the disclosure and the stored `words_sent`. `reportPartsOf` cuts by time above 24,000 words and `reportMergeOf` joins the parts.
- The suggestion: `reportSuggestionOf` reads the `report` role slot, a standard rung, never the quick tier the summarizer uses. It stays on a tool free provider.
- The picker: `usePrepareReport` in `features/meetings/hooks/` holds the route you pinned, shows that suggestion, and drives `ModelControlChip` through `PrepareReportActions`. `REPORT_PROVIDERS` is the list of providers the Rust side accepts; widening it needs a tool free mode for the new provider in `meeting_report.rs` first.
- The write: `prepareMeetingReport` in `store/slices/meetings/` takes the provider, the model and the effort you picked. It takes a latest only claim per meeting and re-reads the meeting after the answer. It saves through `saveMeetingReport`, which replaces the row of the meeting.
- The actions: `addMeetingActionTodo` writes a `todo` reminder with the `meeting_id`; `startMeetingActionSession` calls `createSession` with the action line as the goal and `autoRun` off.
- Tests: `prepareMeetingReport.sqlite.test.ts` runs on the real store; `report.test.ts` covers the parts, the merge, the reply reader and the quoting.
