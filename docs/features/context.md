# Shared context

Goodboy keeps the goal, the decisions and a running summary with the session, so each new agent starts where the last one stopped.

### Decisions

Record a decision once for the roles that receive it. Each decision gets a number, and replacing or withdrawing one needs a reason, which stays next to it.

Changed decisions come first, marked **Added**, **Reworded**, **Withdrawn** or with their replacement number. Closed rows stay struck through until **Mark as read** succeeds.

Click a decision to **Edit** or **Remove** it. **Undo** stays available while the **Context** tab is open.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-decisions-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-decisions-light.webp" alt="The Decisions card of the Context tab with 5 decisions and Mark as read: 7 Show the stuck-delivery banner after the third failed retry marked Added, 5 struck through and Replaced by 7, 8 struck through and Withdrawn, 1 marked Reworded with Show previous, then 6, 4 and 2, each with its reason, Replaced and removed 2 and Add a decision">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### See why each decision was made

You can read the reason behind a decision without opening the run. When Goodboy records a decision from a session, it keeps the reason and shows it as a muted line under the decision, with **Show more** when it runs long.

### Running summary

After a reply, the Context tab opens on the **State**, so you see where things stand. It shows a glyph, a count of blockers or of steps left, and the State's first sentence. Each blocker gets its own row with a warning glyph.

The Summary card has two groups.

- **Next**: numbered steps, the first one leading.
- **Learned**: facts.

Each group shows three items, and **Show all** opens the rest. A long path is shortened in the middle, and hovering shows the full path. Open questions wait under **Needs you** on the Overview. Copied context and agent prompts keep the complete summary.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-summary-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-summary-light.webp" alt="The Summary card of the Context tab: Next 3, with Wire the retry state into notify-relay leading, and Learned 2, with The handler had no idempotency key first">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Context tab

The **Context** tab holds the goal, decisions, summary and explanations, and **Copy context** copies them. The **State** of the running summary comes first, then the cards from Goal down. Linked tasks and projects are on the Overview.

Every card has the same head, with its title, a count from two and its actions on the right. Goal, Decisions and Summary each have one menu with **Edit**, **Versions** and **Change visibility**. An empty card says what it will hold and offers one action.

**Context updates** heads the tab, with **Copy context** on the same line. It shows the last update with its model and cost, and **Update now** runs one on demand. The Goal section can write a title and goal from linked work, but nothing changes until you apply it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-drawer-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/context-drawer-light.webp" alt="The session Stop retried webhooks posting a second credit on its Context tab, beside the places rail, at Decisions 5 with Mark as read, each decision carrying its own mark inline: Added, Replaced by 7, Withdrawn and Reworded, and Show previous">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Who receives what

**Change visibility** in the card menu shows which roles receive each part of the context.

- Planners, implementers, reviewers, debuggers and resolvers get the decisions, but scouts and docs agents don't.
- You always see everything.
- Agents the Lead starts read only their brief, so every part but the goal says "Lead children read only their brief".

The **What Goodboy sends** card shows what each agent gets before it starts. It lists the default parts for each role, and roles that receive the same parts share a row. Each part shows its size in tokens, and each row shows its total. The card says how long the added block can get. It is a small part of a turn, because the chat, the files and the tools come on top. A part with nothing in it is greyed out.

Two roles have their own row. Agents the Lead starts read only the goal, and an Ask question shows its live work limit. Under **Context window**, each running agent shows how full its context is.

### Explanations

The **Explanations** card shows what agents explained about the topics you follow. List topics under **Explain more when it touches** in About you, and a short explanation appears when an agent explains one. **Dismiss** hides it, with **Undo**. The summary's **Learned** block is different: it holds what the work found out, written for the next agent.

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

- Decision marks: `DecisionsSection` renders one list and `markContextRead` clears marks after persistence.
- Summary: `summaryStatusOf` reads State into the status box (`SummaryStatus`): a State line that says blocked, blocker, cannot or can't, or starts with waiting or stuck, is a blocker. `summaryStatusWordOf` counts blockers or Next steps and never names a run state. `summaryDisplayBlocks` leaves State out of the card, `SummaryBlock` folds a group past three, `shortPathOf` shortens a path, and `shareableContext` keeps the complete text.
- Card controls: `SlotSourceActions` keeps the three menu entries together.
- Ask pane: `AskPane` draws `AskPaneBody` in a `DrawerFrame` titled Ask with no icon: `AskEarlierMenu` (the five latest earlier threads), New question and Close. `AskStarters` sends a chip through `sendAskQuestion` at once, `AskFoldedTurn` folds every turn but the last, and `AskTurn` renders each answer through `parseAskAnswer` (bold, inline code, bullets and numbered lists).
- Ask answers: a fenced block or a table goes through `Markdown`, and `AskCodeActions` adds Copy. `SessionWorkspace` draws `AskPane` in `data-session-dock-row`, beside the head frame. `ASK_STYLE_RULES` in `buildAskSystemPrompt` holds the writing rules. `AskChip` draws an agent as its role glyph (`askAgentKindOf`) and a file in mono, 20px tall so chips on wrapped lines keep a gap. `showAskThread` loads before it shows and claims `askThreadPicks`, so a late load is dropped; `sendAskQuestion` sets the new thread only while no other was picked. `askPane.test.ts`, `AskPane/index.test.tsx` and `SessionAskScene.test.tsx` prove each case.
- Ask pack: `askLiveOf` gathers the live work and reads checks through `mountRequestOf` on every host. It redacts each tool call before cutting it. `askLiveSection` redacts script output before keeping its tail. It keeps the section under `ASK_LIVE_BUDGET_TOKENS` and runs `redactSecrets` on every line. `buildAskPack` adds it as the Live work section.
- What Goodboy sends: `sendRowsOf` groups the roles of `ROLE_SLOTS` by their parts and weighs each one with `budgetedSlotsOf`, the function the preamble uses, against `PREAMBLE_SLOT_TOTAL_BUDGET`. Its Lead children row takes its parts from `briefSlotsOf`. `SendsSection` draws it with the `ASK_LIVE_BUDGET_TOKENS` row and one `AgentFillRow` per agent from `liveAgentsOf`, filled by `contextFillOf`. The agent usage footer and the turn footer read the same share from `contextShareOf`. `activeUsageOf` feeds it the latest turn of the agent's current provider. `sendRowsOf.test.ts`, `activeUsageOf.test.ts` and `SendsSection/index.test.tsx` prove it.
- Room of the brief: `budgetedSlotsOf` cuts each part at its `SLOT_BUDGETS` share. What is left of `PREAMBLE_SLOT_TOTAL_BUDGET` goes to the cut parts, in the order of `SLOT_PRIORITY`. It returns the text and the lines it left out, by part. `leadNotesOf` does the same for the notes of the Lead, and `shareRoomOf` is the one rule. `budgetedSlotsOf.test.ts` and `leadNotesOf.test.ts` prove it.
- Card head: `ContextCardHead` draws the head row of every Context card, and `ContextExpander` every fold inside a card.
- Figma link: `parseFigmaFrameUrl` accepts only an https `figma.com` link with a file key and a `node-id`, and keeps just the path and node id. `setSessionFigmaFrame` writes it to the `figma_frame` row of `context_slots` through `writeContextSlotQuietly` (no history row, deleted with the session), and the store changes only after the write succeeded. `contextPreambleParts` adds one `figmaFramePromptLine` for every run, and `figma_reach` only picks its wording. `useLinkFigmaFrame` serves the chip (`FigmaDesignChip`) and the + menu field (`FigmaDesignForm`, only with a session) and drops a stale answer. The browser page menu calls `linkFigmaFrame`, which ends in the same store action. `budgetedSlotsOf` skips the row, so it never reaches the shared context block.
- Figma read: when `figma_reach` is false, `figmaFrameAccessOf` calls `readFigmaFrame` (`figma-reads` slice). It runs `readFigmaFrameInBrowser` and saves `figma-frame-<file>-<node>.png` and `.md` as session goal attachments. `figmaReads` holds the phase per session, `FigmaReadNotice` shows the sign-in ask and the failure line from it, and `setSessionFigmaFrame` clears it when the link changes.
