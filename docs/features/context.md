# Shared context

Goodboy keeps the goal, the decisions and a running summary with the session, so each new agent starts where the last one stopped.

### Decisions

Record a decision once for the roles that receive it. Each decision gets a number, and replacing or withdrawing one needs a reason, which stays next to it.

The newest decision comes first, in two lines. **New** and **Changed** mark what happened since your last visit, and the marks go when you leave the tab. Decisions that no longer hold wait under **Replaced and withdrawn**.

Click a decision to read it whole, with its reason. **Edit** and **Withdraw** are there too. **Undo** stays while the **Context** tab is open.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-decisions-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-decisions-light.webp" alt="The Decisions card of the Context tab with 5 decisions and Mark as read: 7 Show the stuck-delivery banner after the third failed retry marked Added, 5 struck through and Replaced by 7, 8 struck through and Withdrawn, 1 marked Reworded with Show previous, then 6, 4 and 2, each with its reason, Replaced and removed 2 and Add a decision">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### See why each decision was made

You can read the reason behind a decision without opening the run. When Goodboy records a decision from a session, it keeps the reason and shows it when you open the decision.

### Running summary

After a reply, the summary says where the work stands, for you and for the next agent. The Context tab shows it as **Where it stands**: the state in a few lines, then **Next** as numbered steps and **Learned** as facts.

A long path is shortened in the middle, and hovering shows it whole. Copied context and agent prompts keep the complete summary.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-summary-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-summary-light.webp" alt="The Summary card of the Context tab: Next 3, with Wire the retry state into notify-relay leading, and Learned 2, with The handler had no idempotency key first">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Context tab

The **Context** tab is one page, the one agents read with every message. Its parts come in this order: **Goal**, **Where it stands**, **Decisions**, **Files changed** and **Open questions**. A part with nothing in it is not drawn.

Goal, Where it stands and Decisions have a menu beside their title, with **Edit** and **Versions**. **Copy context** is at the top right.

The menu next to it says when the page was last updated, with which model and at what cost. **Update now** runs an update on demand. When an update doesn't work, the line at the top says so and offers **Retry**.

The Goal can also write a title and goal from linked work, but nothing changes until you apply it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-drawer-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-drawer-light.webp" alt="The session Stop retried webhooks posting a second credit on its Context tab, beside the places rail, at Decisions 5 with Mark as read, each decision carrying its own mark inline: Added, Replaced by 7, Withdrawn and Reworded, and Show previous">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Who receives what

Pick a role above the page to read it as that agent does. What the role doesn't get turns pale, with **Not for the Scout** beside the title. The line at the top says how many tokens the role gets with every message, and which other roles get the same.

- Planners, implementers, reviewers, debuggers and resolvers get the decisions, but scouts and docs agents don't.
- Agents the Lead starts get only the goal. The Lead writes the rest for each of them.

When a part is really full, a line shows where it ends for the agents. The decisions or files below it are only for you.

Rest on the model mark of a running agent, under **Now** on the Overview, to see how full its context window is.

### Explanations

**Explained to you** sits under the page and shows what agents explained about the topics you follow. Agents don't read it. List topics under **Explain more when it touches** in About you, and a short explanation appears when an agent explains one. **Dismiss** hides it, with **Undo**. **Learned** is different: it holds what the work found out, written for the next agent.

### Context budgets

Prompts stay small as a session grows. The shared brief has one size, and each part has its own share of it. A long part uses what the others leave free, decisions before the summary. When the brief is really full, Goodboy keeps the newest decisions.

An Ask question reads the live work, not only the summary. That means the last ten tool calls of each running agent, every check with its result, the state of each worktree and each script run with the end of its output. That part stays under 4,000 tokens, and Goodboy hides secrets in terminal and script output before sending it.

### Plans handed to the next agent

A plan goes straight to the implementer. It moves from **Ready to run** to **Ran** and shows which agent used it.

#### Add a Figma design

A session can hold one Figma design. Click **+** in the message box and pick **Add Figma design**. Paste a figma.com link that has a frame selected. In the in-app browser, open the page menu on a Figma tab and pick **Link this frame to the session**. Both ways add the same chip.

The chip sits in the message box next to the attached files. It stays after you send a message. Only its remove button unlinks the design. The Lead and every agent it hands the work to get the link and its node id with the message. Agents read the frame through the Figma MCP read tools. A link without a node id, or from another host, is refused and nothing is saved.

When a run has no Figma tools, Goodboy reads the frame in its browser and gives the agents a picture and the text. If you are not signed in to Figma there, the message box asks once with **Sign in to Figma**, which opens figma.com beside the session, then **Read the frame**. Any other failure shows one line with its reason and **Retry**.

## Under the hood

- Decision marks: `DecisionsSection` renders one list, newest first. `decisionMarkOf` gives the mark, and `useReadOnLeave` calls `markContextRead` when the page closes and the tab is no longer open. A failed write keeps the marks (`context-drawer.test.tsx`).
- Where it stands: `WherePart` draws the State, then the blocks of `summaryDisplayBlocks`. `stateLineOf` gives the Overview its line when a summary has no sentence for the person. `shortPathOf` shortens a path, and `shareableContext` keeps the complete text.
- Part menu: `SlotSourceActions` opens the `contextSlot` actions, Edit and Versions. `ContextUpdateMenu` holds Update now and the last round, read by `useContextUpdate`.
- Ask pane: `AskPane` draws `AskPaneBody` in a `DrawerFrame` titled Ask with no icon: `AskEarlierMenu` (the five latest earlier threads), New question and Close. `AskStarters` sends a chip through `sendAskQuestion` at once, `AskFoldedTurn` folds every turn but the last, and `AskTurn` renders each answer through `parseAskAnswer` (bold, inline code, bullets and numbered lists).
- Ask answers: a fenced block or a table goes through `Markdown`, and `AskCodeActions` adds Copy. `SessionWorkspace` draws `AskPane` in `data-session-dock-row`, beside the head frame. `ASK_STYLE_RULES` in `buildAskSystemPrompt` holds the writing rules. `AskChip` draws an agent as its role glyph (`askAgentKindOf`) and a file in mono, 20px tall so chips on wrapped lines keep a gap. `showAskThread` loads before it shows and claims `askThreadPicks`, so a late load is dropped; `sendAskQuestion` sets the new thread only while no other was picked. `askPane.test.ts`, `AskPane/index.test.tsx` and `SessionAskScene.test.tsx` prove each case.
- Ask pack: `askLiveOf` gathers the live work and reads checks through `mountRequestOf` on every host. It redacts each tool call before cutting it. `askLiveSection` redacts script output before keeping its tail. It keeps the section under `ASK_LIVE_BUDGET_TOKENS` and runs `redactSecrets` on every line. `buildAskPack` adds it as the Live work section.
- Who gets what: `contextReadersOf` groups the roles of `ROLE_SLOTS` by their parts, so a role with a new set gets its own entry. It adds the Lead (`LEAD_SLOT_KEYS`) and the agents it starts (`briefSlotsOf`). `contextReadOf` weighs the text of `sharedContextOf`, the function the prompt uses, and returns the lines it left out. `contextReadersOf.test.ts` and `ContextDrawer/index.test.tsx` prove it.
- Context window: `NowAgentCard` reads the latest turn of an agent's current provider (`activeUsageOf`) and its share of the window (`contextFillOf`). The turn footer reads the same share from `contextShareOf`.
- Room of the brief: `budgetedSlotsOf` cuts each part at its `SLOT_BUDGETS` share. What is left of `PREAMBLE_SLOT_TOTAL_BUDGET` goes to the cut parts, in the order of `SLOT_PRIORITY`. It returns the text and the lines it left out, by part. `leadNotesOf` does the same for the notes of the Lead, and `shareRoomOf` is the one rule. `budgetedSlotsOf.test.ts` and `leadNotesOf.test.ts` prove it.
- Page: `ContextDrawer` draws one `ContextPart` per part, with the title beside the text, or above it below 48rem. `ContextExpander` draws every fold.
- Figma link: `parseFigmaFrameUrl` accepts only an https `figma.com` link with a file key and a `node-id`, and keeps just the path and node id. `setSessionFigmaFrame` writes it to the `figma_frame` row of `context_slots` through `writeContextSlotQuietly` (no history row, deleted with the session), and the store changes only after the write succeeded. `contextPreambleParts` adds one `figmaFramePromptLine` for every run, and `figma_reach` only picks its wording. `useLinkFigmaFrame` serves the chip (`FigmaDesignChip`) and the + menu field (`FigmaDesignForm`, only with a session) and drops a stale answer. The browser page menu calls `linkFigmaFrame`, which ends in the same store action. `budgetedSlotsOf` skips the row, so it never reaches the shared context block.
- Figma read: when `figma_reach` is false, `figmaFrameAccessOf` calls `readFigmaFrame` (`figma-reads` slice). It runs `readFigmaFrameInBrowser` and saves `figma-frame-<file>-<node>.png` and `.md` as session goal attachments. `figmaReads` holds the phase per session, `FigmaReadNotice` shows the sign-in ask and the failure line from it, and `setSessionFigmaFrame` clears it when the link changes.
