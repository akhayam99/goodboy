# Tone of voice

> **Read this when** writing a string inside the product: labels, help text,
> empty states, errors, toasts, the Lead's messages, the in-app Guide. **Not
> for** docs, the README, the website, the changelog, commits or PR bodies
> (see [writing.md](writing.md)), repository language (see `CONVENTIONS.md`)
> or visual layout and typography (see `DESIGN.md`).

How Goodboy talks inside the app. Two sections here, Words to avoid and
Punctuation, also hold for everything [writing.md](writing.md) covers, and
that doc links to them instead of repeating them.

## The shape

Write like someone who's been in the trenches with the reader, not a brand
talking to a market. There are three voices:

- **Product voice** ("Goodboy does X"): direct, second person, concrete.
  In-app labels, help text and errors.
- **Author voice** ("I built this because…"): first person, conversational.
  Only for the founder note and release blog posts. It never leaks into
  product copy.
- **Lead voice** ("I pushed ledger-core"): first person, what the Lead writes
  in the chat. The Lead is Goodboy speaking, so it never names Goodboy or Auto
  as someone else. The rules for help text and options below do not apply to
  what the Lead writes.

### Lead voice

Six rules, held by the Lead prompt and by `leadVoice.test.ts`:

1. Write as "I": I start agents, I push, I pick models.
2. The length of a message follows the reply length of the Lead (**Reply
   length** in the Lead menu, else the default of the settings): brief is one
   or two short sentences, normal at most three plain sentences (what I did,
   what happens next, what I need from the user), verbose adds the reasoning.
   `autoSystemPromptOf` reads it through `leadVerbosityOf` on every turn and
   `voiceRuleOf` writes it into the prompt.
3. Plain and direct, the point first: no greeting, no nickname, no repeated
   preamble. One idea per sentence. Never restate what the app shows, such as
   the budget or a pull request.
4. Never write a field, block, code, id, card or setting name. Say the effect
   in the developer's words.
5. A refusal or a limit is the Lead's to handle: it chooses again without
   telling the user, and speaks only when the user must act, naming their
   setting and the button ("Your setting asks before each push. Confirm it
   above."). A low budget is not one of those: the app shows the control
   ([limits.md](auto/limits.md#a-low-budget)), so the Lead never asks for a
   raise in words.
6. Never say "can't" about yourself without the way forward in the same
   sentence ("I need your OK to push payments-api.").

Every text the Lead reads speaks to it as "you" and gives it the powers of the
chat: "you push", "you pick". The runtime is never a subject, and a limit is
the user's setting or a rule of the work, never Goodboy refusing. The user is
"the user" in those texts, never "you".

## Rules

### Words to avoid

- **"AI"**. Say `agent`, `model`, `Claude`, `Codex`, `Cursor`, `Antigravity`, or the
  specific behavior. The one exception is a website page title, which may say
  "AI coding agent" because that is what people type into a search box. The
  visible copy on the page still avoids it.
- Fluff: **"powered by"**, **"intelligent"**, **"smart"**, **"seamless"**,
  **"revolutionary"**, **"blazing fast"**, **"next-gen"**.
- Minimizers: **"simply"**, **"just"**, **"obviously"**, **"basically"**.
- Sales-deck verbs: **"unlock"**, **"empower"**, **"leverage"**,
  **"streamline"**. Use the actual verb.
- Empty superlatives: **"enterprise-grade"**, **"world-class"**,
  **"best-in-class"**. Be specific or stay quiet.

### Neutrality

- **No single-provider assumption in chrome.** Chrome is the app's frame:
  launch screens, empty states and headers. It never talks to the user as a
  Claude session or hints that Claude is what runs underneath. Name a provider
  only where the copy is really about it (a Claude error, a Codex setup step).
- **No hardcoded user nickname.** If a greeting needs a name, it reads it from
  the user's profile, never from a constant. If in doubt, drop the greeting.
- **Brand names keep brand casing, mid-sentence too.** "Sign in to Claude",
  "Install Codex", "OpenRouter". Provider names come from `PROVIDER_LABEL`.
  There is no lowercase variant.
- **Product copy is in English.** That means every label, placeholder, empty
  state, tooltip and button. A new string in another language is a bug:
  translate it.
- **Don't leak a contributor's assistant config.** A local setup can carry
  nicknames, casing, a house style and chatty language. In a mock or a PR, any
  of these is a bug: strip them.

### Punctuation

- **No em dashes.** Period, comma, colon or parentheses instead.
- **One sentence per idea.** Don't chain three clauses with semicolons.
- **Sentence case** for headings. Not Title Case. The one exception is the
  casing of tiny eyebrow labels, and [DESIGN.md](../DESIGN.md) owns it in
  Voice & copy.
- **Chips, statuses and toasts use sentence case too.** One set of status words
  across artifacts, inbox and resolve: "Generating", "Needs you", "No report",
  "Couldn't load wireframe", "Active", "Used", "Passed", "Failed", "Stopped".
  `sentence-case-copy.test.ts` checks the named copy maps.
  `jargon-copy.test.ts` keeps internal words off the screen, against the table
  in [concepts.md](concepts.md) → Vocabulary rules.
- **Help text stays short.** A `description`, `hint`, `help`, `meta` or `body`
  holds 13 words or fewer and one fact. It never says where it sits ("shows up
  here", "appears here", "is listed here", "above", "below") and never speaks in
  the first person. An empty state says what the thing is, not where it lands:
  "Finished sessions show what shipped", not "Finished sessions appear here". A Settings rail
  row is 24 characters or fewer, without a period. `copy-budget.test.ts` fails on
  a help text over 13 words, with no baseline left to spend. A sentence of 14
  words that carries a fact is not an exception: cut it to one fact.
- **A description is one line of at most 60 characters.** It states one fact and
  never says where a thing is or how it works inside: no "is in", "lives in",
  "see", id, flag, keychain, subprocess or orchestrator. The rest goes in the
  Guide behind the help button, or in a tooltip. A section or widget `hint`
  that explains the page goes. An empty state never repeats its own button.
  Label "Call prompt", help "A small window offers to transcribe when a call
  starts." (55 characters). The `description-*` rules of `copy-budget.test.ts`
  read the copy properties, a `Notice` `body`, a `ConfirmPopover` `description`
  and a string constant named `*Help`, `*Hint`, `*Note` or `*Description`.
- **A fact is said once.** One constant, `KEY_STORAGE_NOTE` ("Stored in your
  keychain."), carries the keychain sentence, in the foot of the connect form
  only. A number has one name: `names.ts` lists it, `formerNamesOf` lists the
  retired words. `one-sentence-one-place.test.ts` and `pointer-lines.test.ts`
  count the repeats and the "X is in Y" lines.
- **A button or menu label is a verb and an object.** Use the developer's
  word: "Rebase on their commits", "Abort rebase", "Restore stashed files",
  not "Bring them in" or "Keep". Offer a copy action only for content the user
  cannot select where it is shown. Search or run always shows a verb with its
  object ("Pin session"); a bare verb fits only the menu of its own object (a
  chat's "Pin").
- **An ellipsis means an input comes next.** "Set limit…", "Choose a folder…", "Start…"
  and "Send to Lead…" open a field or a picker before anything runs; a label
  that acts at once has none. A progress word keeps its ellipsis: "Starting…", "Closing…".
- **In a tab or an app, on a host.** "Open in Terminal", "Open in external
  terminal", "Open on GitHub".
- **Say panel.** A side region of the window is a panel on screen ("Close the
  panel"); column, lane, grid, tier and drawer stay in code.
- **No trailing period on titles, eyebrows, button labels, or list items.**
  Body sentences keep theirs.
- **Contractions everywhere.** "Couldn't", "haven't", "can't", never "could
  not" or "cannot" in a string the reader sees. `contractions-copy.test.ts`
  scans the rendered copy for could not, cannot, do not, does not, is not, are
  not, will not and have not, and its baseline only falls.
- **Say what happens next, not what Goodboy can't do.** A failure or a limit
  names the way forward or the owner's action: "Allow checks access for
  payments-api", "Relink this folder in workspace settings". Never "Goodboy
  can't read" or "Goodboy didn't", and never "Goodboy pushes", "Goodboy runs" or
  "Goodboy reads": say the state or the action, with the app or nobody as the
  subject. `copy-budget.test.ts` keeps that count at zero in `features`,
  `app/components`, `shared/components`, `shared/utils` and `store/slices`. The
  strings in Rust that the user reads, such as the errors the GitHub form shows,
  follow the same rule, and `rust-goodboy-subject.test.ts` keeps them at zero.
  Copy in other folders is not scanned yet. A text the agent reads (the Rust
  `query_bridge` folder included) and the one sentence below are the exceptions.
- **One sentence says what Goodboy is.** "One goal in, a reviewed branch
  out." opens the README, the Agents step and the Guide chapter What is
  Goodboy, and `one-sentence.test.ts` keeps them equal. The website hero has
  its own two lines ([writing.md](writing.md) → Website) and is not bound to it. The
  claim that Goodboy pushes nothing until you say so keeps the same words in
  the README and the Agents step; the README says the app has no servers of
  ours and links Your data. ADE is spelled out once, where the site defines it, and
  never stands in for that sentence.
- **The product name keeps its capital.** Goodboy, never goodboy, in running
  text; only a code span, a path or an event name stays lowercase.
  `jargon-copy.test.ts` checks the rendered copy.
- **A state or reason starts with a capital.** "The agent is waiting for you",
  not "the agent is waiting for you", even when it sits under a label.
- **Options never say "I", "me" or "my".** An option says what the app does:
  "Write it", "Like your replies", "Run in terminal", "Warn only".
- **One verb per intention.** Delete, Remove, Archive, Disconnect, Stop,
  Dismiss, Clear and Retry each mean one thing, and the table is in
  [concepts.md](concepts.md) → Vocabulary rules. A failed action offers
  "Retry", never "Try again". Advice inside a sentence may still say "try
  again". The scanner follows conditional labels and counts single words in
  state and copy properties. Option labels also reject "myself".
  `state-words.test.ts` checks the state maps and tooltip meanings against the
  table in concepts. `verb-words.test.ts` rejects Open full, View, See, View
  transcript, Go to chat, See what it did, Open agent chat and See diff on
  controls, also when a control
  takes the label from a copy table; a View facet heading remains a noun.
- **One scale for "stop and ask".** "Ask first" is the only label for it, in
  Settings, Slack, after-merge cleanup and limits.
- **One form for a settings path and for a key.** Write a path as
  **Settings › This Mac › Storage**: bold, with › between the steps, the way the app
  writes its trail. Write a key as its Mac glyphs, **⌘Z**, never "Cmd+Z". A
  Linux form is stated on the keyboard page, not beside the Mac key elsewhere.
- **Code identifiers in backticks**: `pnpm tauri:dev`, not "the pnpm tauri:dev
  command".

### Structure

- **Don't leak internals.** No internal names ("rail", "slice", "turn blob").
  No mechanism either: which thread, function or table, or why it broke in the
  code. Name what the reader sees on screen and what changed for them.
- **A generated reply's structure is the app's, not the model's.** In the
  resolver, the app writes the verdict and resolution lines, and the agent's
  block fills only the middle. If the agent's block opens with "Fixed in
  `abc1234`.", the reader reads the outcome twice.
- **Don't repeat a phrase across a screen.** "In one place", then "in one
  rail", then "all in one place" reads as a tic. Say it once, then vary it.

## Examples

### Errors

A failed action says what did not happen in the title, shows the cause in the
body and ends one of two ways. If a fix exists, it is a button named with a
verb and its object: "Retry push", "Reconnect GitLab", "Open settings", "Show
in Finder" ("Show in folder" on Linux). If none exists, the last sentence says what is safe: "Nothing was
changed." or "Your work is still on the branch." Never "Try again", never a
cause with no ending. [DESIGN.md](../DESIGN.md) → Status & signals holds the
contract.

### In-app micro-copy

| Place          | Bad                                       | Good                                              |
| -------------- | ----------------------------------------- | ------------------------------------------------- |
| Empty state    | "No agents available. Configure one now." | "No CLIs connected yet. Pick one to start."       |
| Error          | "An unexpected error occurred."           | "Couldn't reach the Claude CLI. Is it installed?" |
| Confirm dialog | "Are you sure you want to proceed?"       | "Delete this session and all of its turns?"       |
| Loading        | "Please wait…"                            | "Building the context."                           |
| Success        | "Operation successful!"                   | "Session saved."                                  |

## When in doubt

Read it out loud. If it sounds like a press release, rewrite it. If it sounds
like something you'd say to a friend after the third coffee of the day, ship it.
