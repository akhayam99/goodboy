# Writing

> **Read this when** you write words a person reads outside the app: docs,
> the README, `FEATURES.md`, guides and other website pages, the changelog
> and release notes, commit messages and PR bodies, posts. **Not for** the
> words inside the product (labels, help text, errors, the Lead's messages),
> which [tone-of-voice.md](tone-of-voice.md) owns.

We write the way one developer talks to another across a table. The home page
is the reference: its hero, the beats of its tour and Install. A new
line should sit next to that copy without a seam.

Two rules cover both this doc and the product copy, and
[tone-of-voice.md](tone-of-voice.md) holds them once: the
[words to avoid](tone-of-voice.md#words-to-avoid) and the
[punctuation](tone-of-voice.md#punctuation) (no em dashes, sentence case, no
period on a title, one form for a settings path and a key).

## The register

- **Talk to the reader.** Second person, plain words, the tone you would use
  with a colleague. Not stiff, not slangy. "Sign in with the plans you already
  pay for", not "The app has no servers of ours".
- **Read it out loud.** If you would not say it to a colleague, rewrite it.
  If it sounds like a press release, rewrite it.
- **Use contractions** the way people speak: you're, it's, don't, can't. "You're
  not paid to explain everything twice", not "You are not".

## Sentences

- **Full sentences.** A subject and a verb, every time. Short is fine,
  telegraphic is not. "Nothing merges until you click Merge", not "Merged, one
  at a time".
- **Cause and effect in one sentence.** Link the two halves with so, when,
  until or if. "Each project gets its own worktree, so your checkout stays
  untouched", not "Own worktree per project. Checkout untouched."
- **Mixed lengths.** Most sentences stay under 20 words, the odd short one
  lands a beat, and no run of sentences has the same shape.
- **A verb and a named actor.** Say who does what: you, the Lead, an agent, a
  reviewer. "If a check fails, an agent reads the log and pushes the fix", not
  "A failing check gets fixed".
- **The point first.** Open with what the reader gets, then the detail that
  backs it. A sentence that opens on a list of labels buries its point.
- **Correct grammar.** "It's" only for "it is". "Read" is also the past of
  "read". One tense per sentence.

## Words

- **The plain word.** No cute or slangy words ("babysitting"), no metaphors,
  no analogies, no nouns we coined and then use as if the reader knew them.
- **No slogans.** No paired aphorisms ("Issue in. Pull request out."), no
  staccato triads, no "Your X, our Y" riffs in running text. Say what happens:
  "When an agent stops, a new one takes over without you explaining anything
  again".
- **Lists that grow stay out.** Don't enumerate providers or integrations in a
  sentence that has to stay true. Speak to what the reader has: "your coding
  agents", "the agents you already use".

## What goes on the page

- **Say it once.** Never repeat what the header, the picture or an earlier
  section already said, and never repeat a phrase across sections.
- **Every sentence carries a fact.** Cut reassurance with nothing in it ("It
  runs on your machine, against your repos") and captions that only restate
  the picture.
- **Claim what ships today.** "Reads and comments on Linear issues", not
  "Full Linear integration". An unknown is left out and asked about, never
  guessed.
- **Respect the length of the surface.** Cut before you squeeze. A changelog
  entry is a sentence or two, not a spec of every label.
- **No internals.** No internal names, no thread, function or table, no
  account of why something broke. Name what the reader sees and what changed
  for them. A contributor section is the exception, below.
- **Invite, don't disclaim.** Try it on real work, open an issue when
  something feels off. No list of what is missing, no "not yet", no
  verification status.
- **The license is one line.** Name it, link it, stop. Goodboy is source
  available, never "open source".

## Headings

- **A reference heading names the thing.** In docs, the README, `FEATURES.md`,
  guide sections and changelog entry titles, a heading names the feature or
  the task in words a user would search for: "Search and navigation", "Set a
  limit on a run", not "Go anywhere, find anything".
- **A story heading is a sentence.** On the home page, in guide and article
  titles and in posts, a heading is a full sentence a developer would say:
  "Once both are merged, one click removes the worktrees and frees the space".
  Never a fragment, a pun, a slogan or a coined phrase.
- **Titles that still fit as the app grows.** "Turn any issue into a session"
  outlives "Turn a Linear issue into a session". Name the integration in the
  body.
- **Don't echo the label.** A title under an eyebrow does not repeat the
  eyebrow's words.

## Docs

- **Human part first.** A doc the README or the site links to opens with what
  the thing is and what you do, step by step, then how it works. Detail for
  contributors goes last, under its own heading. Docs written only for agents
  (`AGENTS.md`, `CONVENTIONS.md`, the TypeScript and styling guides, traps)
  keep their dense shape, but still in full sentences.
- **A feature page stays short and plain.** Sentences have 30 words or fewer,
  paragraphs 120 or fewer and a picture description 25 or fewer. The body
  holds no code identifier and no source path: those go in the
  `## Under the hood` section at the end of the page. It never says
  "Experimental" and never names a platform the app does not ship for (macOS
  and Linux). It names no screen the app retired. `scripts/check-doc-budget.mjs`
  counts the breaches per page and a count only falls. The README,
  `docs/first-session.md` and the `docs/walkthroughs/` pages sit under the same
  count. A walkthrough has numbered steps, Harborline data, one line on why it
  works and 150 to 200 words.
- **The first sentence of a feature item** says what it does for the reader,
  in 25 words or fewer, because the site and `FEATURES.md` copy it
  ([recipes/feature-doc.md](recipes/feature-doc.md)).

## Website

The home page is the reference. Copy for a new section reads like the copy
next to it.

- **The hero names what Goodboy is.** The title reads "The agentic development
  environment" and "for your coding agents", one per line, with no full stop.
  The eyebrow above carries the motto, "Your subscription, our harness". The
  lead under it says where it runs and what you do with it.
- **A film chapter has a sentence heading and a short lead.** The heading is
  the whole beat in one sentence ("Testers and a reviewer check the work
  before it reaches you"). The lead adds who does it and what you do, in one
  or two sentences ("A Resolver reads the comment, pushes the fix and drafts
  the reply. You read it and send it.").
- **Short beats only at the edges.** The opener and the close may be short
  spoken lines ("Time and tokens matter", "Save them"). A line used once on the
  page does not come back in the close.
- **The reassurance sits next to the action.** "Free on macOS and Linux"
  belongs beside the download button, where the cursor already is.
- **One link per section, and no repeats.** The hero has no second call to
  action when the header already has it.
- **Leave out what the picture already says.** No count of repos next to a
  goal, no caption that names the example.
- **Sentences on a marketing page stay at 20 words or fewer.** `pnpm
check:page` fails on a longer one.
- **An eyebrow copies a `FEATURES.md` group name** verbatim, or one of the few
  page eyebrows the page check lists.
- **Mock data is believable.** Mock names only, models the app ships, and each
  role picks its own model and effort.

## Changelog and release notes

The contract Goodboy reads (headings, the one-way paragraph, the hidden meta,
the length caps and the lint) is [release-command.md](release-command.md) →
Format. This section is how the words read.

Release notes speak as the team that makes Goodboy: "we" decide and explain,
"you" get the result. The voice is confident and plain, with no greeting, no
sign-off and no jokes. Most of an entry reads like a list you scan; the voice
shows in the opening sentence and in the odd line on why.

- **The opening sentence names the main change.** Start with "This release",
  say the one or two things that matter most and stop. It is never an index of
  every entry.
- **An entry title is the feature's name.** A noun phrase a user would search
  for, like "Translucent window" or "Agent permissions by role". Not a
  sentence, not a metaphor, and never an object that acts ("Agents wear a calm
  tone by role").
- **An entry opens on what you can do now.** "You can now ...", or what is now
  true for you: "Every agent now gets ...". Two sentences, three for the main
  entry of the release.
- **Say why only when it isn't obvious.** One "we" sentence on what we wanted
  for you, usually only in the main entry: "We wanted Goodboy to sit on your
  desktop instead of covering it." The why is the intent, never what broke
  inside. A "we wanted" on every entry reads like a press release.
- **A fix names what you saw go wrong, in the past tense.** Start with
  "Fixed", then the symptom on screen: "Fixed toasts leaving the bottom corner
  when there was room for them." Write "Fixed an issue where" only when the
  sentence needs it. One fix per line. Never the cause, the mechanism, how
  long it lasted or who it hit. The internals belong in the issue tracker.
- **The words on the screen, never ours.** Name what the user sees. No
  internal name for a role, a step or a part of the app ("the scribe", "a
  helper", "plan code").
- **A patch stays short.** Two or three entries at most, the rest are `Fixed`
  lines. A small visible tweak (a dot, a color, how a count looks) is never an
  entry.
- **What stays out.** Anything a user cannot see: refactors, tests, CI,
  tooling, docs, file or store layout, renames, performance nobody can feel,
  and what the previous release already said. File paths, function, module,
  setting-key and tool names. Filler that says a change happened without
  saying which ("various fixes", "polish"). A one-line wording tweak as its own
  entry.
- **Several small changes on one screen** become one `Fixed` line that names
  the screen.

| Part    | Before                                                                                                                                                      | After                                                                                                                                                                         |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opening | The Lead updates the pull request you already have, shows what it is doing in the chat, reports read cleanly, and any ongoing call can be transcribed.      | This release keeps the Lead on the pull request you already have, and shows you what it's doing while you wait.                                                               |
| Title   | One set of rights per agent role                                                                                                                            | Agent permissions by role                                                                                                                                                     |
| Entry   | Each agent role has one list of what it may do, and every step follows it. The scribe can update the pull request title and body and answer review threads. | Every agent now gets only the permissions its job needs. The one that writes the payments-api pull request description can answer reviewers, but it can't edit files or push. |
| Why     | Click the drop in the top bar and the sidebar, the bars and the menus let your desktop show through.                                                        | We wanted Goodboy to sit on your desktop instead of covering it. Click the drop in the top bar and the sidebar, bars and menus let your wallpaper through.                    |
| Fix     | A toast stays in the bottom corner unless the message field below it would be covered.                                                                      | Fixed toasts leaving the bottom corner when there was room for them.                                                                                                          |
| Fix     | Pull requests in ledger-core show the queued check state.                                                                                                   | Fixed ledger-core pull requests not showing their queued checks.                                                                                                              |

## Commits and pull requests

The format (types, scopes, the 72 character header, commitlint) is in
[CONVENTIONS.md](../CONVENTIONS.md) → Conventional commits. This is how they
read.

- **A commit subject says what changes, in plain words.** Lowercase, either as
  an instruction ("add three guides on briefs, forgetting and workflow") or as
  what is now true ("the home film follows your scroll"). A fix says what works
  now. Not "no approve for the old plan while v2 is written".
- **A commit body explains why**, in full sentences.
- **Commits are grouped by concern.** One commit, one reason to change.
- **A PR body answers What, Why and Test plan in full sentences.** It
  describes a fix by what now works. The repository is public, so the PR body
  never says how bad a bug was and holds no real site or personal data. Unlike
  the changelog, it names the code paths, tests and checks that prove each
  claim. Semicolons and middots are not
  sentence glue: "Every row starts ticked. Untick what you want to keep, then
  press Clean.", not "Rows start ticked; untick, then Clean".

## Never

- The tells of generated text: middot triads ("Free · macOS · your
  subscription"), "bring your own ___", titles shaped like "Your X, made
  better", grand absolutes, colon chains that list four nouns, every sentence
  the same length.
- The word "AI" in visible copy. A page title may say "AI coding agent" when
  that is what people search for.
- Em dashes and en dashes.
- A competitor's name, a real company or person in an example (mock names
  only: Harborline, Northwind, Acme, Cascadia, ledger-core, notify-relay,
  payments-api), or "open source" for Goodboy.
- A fact nobody checked.

## Examples

| Bad                                                                                                     | Good                                                                                                |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| One goal in, a reviewed branch out.                                                                     | When an agent stops, a new one takes over without you explaining anything again                     |
| Merged, one at a time                                                                                   | Nothing merges until you click Merge                                                                |
| A failing check gets fixed                                                                              | If a check fails, an agent reads the log and pushes the fix                                         |
| You stop babysitting terminals and start reviewing diffs.                                               | Run your coding agents side by side and let Goodboy pick the right model and effort for every step. |
| Runs Claude Code, Codex, Cursor, Gemini and Copilot side by side                                        | Runs the coding agents you already use, side by side                                                |
| Your tools. Your keys.                                                                                  | Connect the tools you work in and the coding agents you already pay for                             |
| It runs on your machine, against your repos.                                                            | Free on macOS and Linux.                                                                            |
| Why a monthly cap does not stop a runaway session                                                       | Why a monthly cap doesn't stop a runaway session                                                    |
| Five of seven launches used to show an empty window. Every database call ran on the thread that paints. | Fixed the window opening empty at launch.                                                           |
