# Meeting report

Turn the transcript of a call into a short report, with its decisions and actions, in one request that you start.

### Write report

**Write report** sits at the top of the Report rail on the meeting page. Home never offers it. The report never starts on its own. Type what you need in the box, or press one of three examples: **Decisions and who owns what**, **A short update for the client**, **Open questions and risks**. Leave the box empty for a summary, decisions and actions.

Under the box a line says **Nothing is sent until you press Write report**. It adds how many words go out and that a copy may remain in the history of your provider. Next to **Write report** you pick the agent, with the same picker the start forms use. The choice lasts until you leave the page. **Show what is sent** opens the exact text.

The report follows your question. It is built from a closed kit of sections: summary, decisions, actions, owners, open questions, client update, timeline and risks. The page writes them one under the other, each under its own heading, and an action keeps **Add todo**. Under the sections, **You asked** repeats your question.

Write again and the new report replaces the old one in place. While it writes, a skeleton shows and **Write report** reads **Stop**, which keeps the old report. When the new one lands, **Undo** brings the one before back. Undo lasts until the next write or until you leave the page.

A report written before this kit keeps its summary, decisions and actions. You can read it as it was, and a new one written beside it replaces it.

In a second window the first report saved wins. A late answer is dropped. Undo does nothing if the report changed meanwhile.

The request goes to the agent you picked, as one question with no tools. It gets no folder to read and no chat row is created. The picker lists only agents that can run with no tools. Today that is Claude, with its models and effort levels. Another provider has no such mode. If the agent you picked isn't connected, the click says so and sends nothing.

The transcript travels as quoted text. A line in a call may tell the model to read a file. It is only a line of the call, because the request has no tool to act on it.

### Long calls

Goodboy cuts a call longer than one request holds by time, gets an answer for each part and joins the answers in order. The report then stores the real number of words that were sent, never an estimate.

### When it fails

A failed request shows **Report failed** and the reason, for example that you are signed out or out of quota. **Retry report** runs again with the same hint. An answer that isn't a report is refused, and nothing partial is shown. The old report stays until a new one lands. If you delete the meeting while a report is running, the late answer is dropped.

### Actions

Each action in the report can become a todo linked to the meeting, or a session. **Start** shows the session brief before anything starts. The brief is that one action line and nothing else: no transcript and no meeting title. If saving fails, the action stays where it is and the error says why. Goodboy never creates an issue from an action.

## Under the hood

- The call: `meeting_report.rs` runs `meeting_report_run` through `run_side_job` with `tools_disabled`, no read roots, a scratch folder as the working directory, and `--no-session-persistence`. Only the `anthropic` provider is accepted; every other id fails with `no_tool_free_mode`. The transcript travels on stdin. `meeting_report_cancel` kills a run by its id.
- The wrapper: `features/meetings/report/reportPromptOf.ts` quotes the transcript with `untrustedBlock`, see [untrusted-text](../architecture/untrusted-text.md). `reportOutputOf.ts` reads the answer and throws on anything that is not a list of sections from the closed kit, or the older summary, decisions and actions. `reportSectionsOf.ts` checks each section of the kit: summary, decisions, actions, owners, open questions, client update, timeline and risks. A kind outside the kit is skipped.
- The words: `reportWordsOf` is the one function behind the line, the disclosure in the confirm and the stored `words_sent`. `reportPartsOf` cuts by time above 24,000 words and `reportMergeOf` joins the parts.
- The suggestion: `reportSuggestionOf` reads the `report` role slot, a standard rung, never the quick tier the summarizer uses. It stays on a tool free provider.
- The picker: `usePrepareReport` in `features/meetings/hooks/` holds the route you pinned, shows that suggestion, and drives `ModelControlChip` through `AskBox`. `PrepareReportActions` still serves the event card. `REPORT_PROVIDERS` is the list of providers the Rust side accepts; widening it needs a tool free mode for the new provider in `meeting_report.rs` first.
- The write: `prepareMeetingReport` in `store/slices/meetings/` takes the provider, the model, the effort and the hint you picked. The hint travels in the user message beside the quoted transcript, never in the system prompt. It takes a latest only claim per meeting and re-reads the meeting after the answer. It drops the answer when the stored `updated_at` differs from the one it saw at the start. It saves through `saveMeetingReport`, which replaces the row of the meeting. The row keeps the question (`ask`) and the sections (`sections`, added by m260) beside the summary, the decisions and the actions, which are still derived from the sections. A report written before m260 has an empty question and no sections.
- Stop and Undo: `stopMeetingReport` ends the claim and cancels the run. `restoreMeetingReport` writes the report before back only when the stored one still has the `updated_at` of the report it replaces. The report before lives in the state of `usePrepareReport`, so it ends with the page.
- The hint field: `ReportHintPopover` in `shared/components/`, shared with the session report.
- The actions: `addMeetingActionTodo` writes a `todo` reminder with the `meeting_id`; `startMeetingActionSession` calls `createSession` with the action line as the goal and `autoRun` off.
- Tests: `prepareMeetingReport.sqlite.test.ts` runs on the real store; `report.test.ts` covers the parts, the merge, the reply reader and the quoting.
- The rail: `ReportRail` in `features/meetings/components/` draws `AskBox`, then `ReportSections` for a report whose `sections_json` reads through `reportSectionsOfReport`. A row it cannot read falls back to `ReportTab`, the old three part design. `reportSectionRowsOf` turns each section into rows and is the one place that knows the shape of every kind.
