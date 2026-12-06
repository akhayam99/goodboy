# Tone of voice

> **Read this when** writing any user-facing string: README, website,
> release notes, in-app copy, error messages. **Not for** repository language
> outside product copy (see `CONVENTIONS.md`) or visual layout and typography
> (see `DESIGN.md`).

How Goodboy talks. If a human reads the string, these rules apply. That
covers the README, the website, release notes, in-app copy and error messages.

## The shape

Write like someone who's been in the trenches with the reader, not a brand
talking to a market. There are three voices:

- **Product voice** ("Goodboy does X"): direct, second person, concrete.
  README, feature sections, in-app labels.
- **Author voice** ("I built this because…"): first person, conversational.
  Only for the founder note and release blog posts. It never leaks into
  product copy.
- **Lead voice** ("I pushed ledger-core"): first person, what the Lead writes
  in the chat. The Lead is Goodboy speaking, so it never names Goodboy or Auto
  as someone else. The rules for help text and options below do not apply to
  what the Lead writes.

### Lead voice

Five rules, held by the Lead prompt and by `leadVoice.test.ts`:

1. Write as "I": I start agents, I push, I pick models.
2. A message is at most three plain sentences: what I did, what happens next,
   what I need from the user.
3. Never write a field, block, code, id, card or setting name. Say the effect
   in the developer's words.
4. A refusal or a limit is the Lead's to handle: it chooses again without
   telling the user, and speaks only when the user must act, naming their
   setting and the button ("Your setting asks before each push. Confirm it
   above.").
5. Never say "can't" about yourself without the way forward in the same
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
  Body sentences keep theirs. The one exception is a hero line that stands
  alone, because it is read like a spoken beat ("Stop re-explaining yourself.").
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
  its own line, "Your subscription, our harness", and is not bound to it. The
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

- **Show the problem, then the fix.** "You have four CLIs open, each holding a
  different version of the same task. Goodboy holds the context once and
  hands it to whichever one you run next." Not "Goodboy is an AI orchestration
  platform."
- **Concrete over abstract.** "A cheap model to scout, a smart one to plan, a
  mid one to implement" beats "intelligent multi-model routing".
- **Specific friction the reader has felt.** "Re-pasting the goal into a new
  window." "Burning Opus on a one-liner."
- **No feature inventory dumps.** Pick the few features that matter and write
  them as scenarios. Leave the rest in a short list, one line each.
- **Headings name the feature, in one register.** A heading in the README or
  a feature-area guide names the feature in plain words: "Search and navigation", not
  "Go anywhere, find anything". A site eyebrow copies the `FEATURES.md` index group
  name verbatim. A
  site h2 says what you get in one plain sentence of seven words or fewer,
  never a question or a slogan. The one brand line, "Stop re-explaining
  yourself.", heads the Shared context chapter, where the page delivers on
  it, and stands alone as the last block before the footer.
- **Don't echo the label in its own title.** Eyebrow "Workflow Studio", title
  "Build it once, reuse it forever", not "Build the workflow once".
- **Don't repeat a phrase across sections.** "In one place", then "in one
  rail", then "all in one place" reads as a tic. Say it once, then vary it.
- **Don't leak internals.** No internal names ("rail", "slice", "turn blob").
  No mechanism either: which thread, function or table, or why it broke in the
  code. Name what the reader sees on screen and what changed for them.
- **A feature page stays short and plain.** Sentences have 30 words or fewer,
  paragraphs 120 or fewer and a picture description 25 or fewer. The body
  holds no code identifier and no source path: those go in the
  `## Under the hood` section at the end of the page. It never says
  "Experimental" and never names a platform the app does not ship for
  (macOS and Linux). It names no screen the app retired, such as an Auto
  agents entry in the session rail. Agents names only the tree of a run's
  agents. `scripts/check-doc-budget.mjs` counts the breaches per
  page and a count only falls. The README, `docs/first-session.md` and the
  `docs/walkthroughs/` pages sit under the same count. A walkthrough has numbered steps,
  Harborline data, one line on why it works and 150 to 200 words.
- **Phrase titles so they still fit as the app grows.** "Turn any issue into a
  session" outlives "Turn a Linear issue into a session". Name the integration
  in the body, not the title.
- **A generated reply's structure is the app's, not the model's.** In the
  resolver, the app writes the verdict and resolution lines, and the agent's
  block fills only the middle. If the agent's block opens with "Fixed in
  `abc1234`.", the reader reads the outcome twice.
- **Thread the headline through the page.** If the hero promises "stop
  re-explaining yourself", bring it back where the page delivers on it.

### Layout

- **Put the reassurance next to the action.** "Goodboy is free and
  source-available" belongs right above the Install button, where the cursor already is.
- **Keep the sharp word.** "You micromanage which model gets which task" lands
  harder than "you babysit". Between two true words, take the one with edge.

### Site copy

The home page is the reference. Copy for a new section reads like the one next
to it.

- **The hero is two short lines.** "Your subscription" and "Our harness", one
  per line, no comma and no full stop. The eyebrow above says what it is and
  where it runs. The lead under it is one sentence on what the developer does
  with it.
- **An h2 is the outcome, not the feature.** "The same task for a third of the
  bill", "Connect your repos once", "Stop re-explaining yourself". Seven words
  or fewer.
- **A lead has two sentences, and each one gets its own line.** The first is
  the developer's situation ("You probably work across more than one
  project."). The second is what Goodboy does about it. Break the line where a
  sentence ends, never in the middle of one. Put a small gap between the two
  lines when they are two thoughts, none when the second carries on the first.
- **One beat per caption.** A caption under a mock is ten words or fewer, in
  the present tense, and says the one thing that just moved on screen ("The
  old one stays, marked Replaced.").
- **One link per section, and no repeats.** A section ends on one centred
  "See more". The hero has no second call to action when the header already
  has it.
- **Leave out what the picture already says.** No count of repos next to a
  goal, no label on a chip that only needs its colour.
- **Mock data is believable.** Each role picks its own model and effort from
  the models the app ships, and two agents with the same role do not have to
  share one. Never write a model the catalog does not have.
- **Proper words, not cute ones.** "Read" in the past tense, "it's" only for
  "it is", no "babysitting", no "seamless".

### Release notes

The changelog is the one place allowed to sell a little, and it earns that by
being short. The lead line is the pitch. Everything under it is plain fact.
The exact contract Goodboy reads (headings, the one-way paragraph, the hidden
`area`/`screen`/`image`/`pr` meta) is [release-command.md](release-command.md)
Format; this section is about how the words in it should read.

- **The heading names the capability, not a mood.** "Pull requests carry the
  queued check state" not "The pull request tells the truth". Objects do not
  tell, know, feel or remember.
- **Budget the length.** The headline feature gets a lead line plus at most
  three short paragraphs. Every other feature gets one or two. A fix gets one
  line. Cut any paragraph that explains why the old behavior existed.
- **Never explain the mechanism.** A fix says what the reader saw before and
  what they see now, then stops. No thread names, no function, variable, table
  or module names, no "the cause was X", no account of how the bug happened or
  how the fix works inside. The internals belong in the PR description and the
  commit message. Nobody outside the team reads a changelog to learn them. The
  announcement post follows this rule too.
- **Say what ships, and stop there.** Public copy (README, docs, website,
  changelog, posts) describes what Goodboy does. Some things belong in the pull
  request description and the issue tracker, not in the copy: verification
  status, open gaps, trade-offs and work not done yet. No "Follow-up:" lines,
  no "known limits" sections, no "not yet", no caveat paragraphs.

### What stays out

A line earns its place by being something a user can see or do. Keep these out
of every entry, title and fixed line:

- Anything a user cannot see: refactors, tests, CI, tooling, docs, file or
  store layout, renames, performance work nobody can feel, and things the
  previous release already said.
- File paths, function, module, setting-key and tool names, and any
  "how it works" detail. Names a user reads in the app are fine.
- Filler that says a change happened without saying which: "generic copy
  improvements", "various fixes", "polish", "cleanup". Name the one thing the
  user will notice, fold several small ones on one screen into a single
  `Fixed` line that names the screen, or drop them.
- A one-line wording tweak as an entry or a picture. It is a grouped line, or
  nothing.
- Sales words and tells of generated text: "seamless", "powerful",
  "supercharge", "unlock", titles shaped like "Your X, made better", grand
  absolutes ("always", "never", "everything"), and lists of three nouns joined
  by middots or commas for rhythm.

Write each sentence as a developer would say it to a teammate: verb first, one
concrete thing, the screen or key by its name in the app.

### Grounded

- **Don't oversell.** "Reads and comments on Linear issues" not "Full Linear
  integration". Claim what the app does today, nothing bigger.
- **Invite, don't disclaim.** "Try it on real work, open an issue when
  something feels off" beats "Production-ready since day one" and beats a list
  of what is missing.
- **The license is one line.** Name it, link it, stop. Its terms live in
  `LICENSE.md`.

## Examples

### Headlines

Bad:

> Revolutionize Your AI Workflow with Unified Multi-Provider Orchestration

Good:

> Stop re-explaining yourself.

Bad:

> AI-Powered Workspace for the Modern Developer

Good:

> One inbox for every pull request

### Feature copy

Bad:

> Goodboy leverages advanced AI routing to seamlessly orchestrate your agents
> across providers, unlocking unprecedented productivity gains.

Good:

> Each task goes to the right model, and Goodboy gives you a heads-up before you
> burn Opus on a one-liner. Every session shows its cost in real time.

### Workflow description

Bad:

> Create powerful multi-step automations with our intuitive workflow builder.

Good:

> Refactor incoming? Set up a sequence: a cheap model to scout, a smart one to
> plan, a mid one to implement, another to review, and a final one to open the
> PR. Each step uses the right model, so you're never paying Opus prices to run
> a grep.

### Install instructions

Bad:

> Get started instantly with our blazing-fast installer.

Good:

> No waitlist, no email, no sign-up. Plug in the Claude, Cursor, Codex or
> Antigravity you already pay for and you'll be running on your own machine in a
> minute.

### Fix line

Bad:

> Five of seven launches used to show a window with a title bar and nothing in
> it. Every database call the boot makes ran on the thread that paints, so a
> slow query parked the thread. Those calls now run off it.

Good:

> Goodboy used to open with a blank window five times out of seven. It now
> paints on every launch.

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
