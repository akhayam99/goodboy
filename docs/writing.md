# Writing

> **Read this when** you write or move a doc page, or write words a person reads
> outside the app: the README, `FEATURES.md`, guides and other website pages, the
> changelog and release notes, commit messages and PR bodies. **Not for** the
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
- **The license is one line.** Name it, link it, stop. Goodboy is open
  source under the MIT license.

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
  "Experimental" and names no screen the app retired. The README, the site and the
  changelog name macOS and Linux. `scripts/check-doc-budget.mjs`
  counts the breaches per page and a count only falls. The README,
  `docs/first-session.md` and the `docs/walkthroughs/` pages sit under the same
  count. A walkthrough has numbered steps, Harborline data, one line on why it
  works and 150 to 200 words.
- **The first sentence of a feature item** says what it does for the reader,
  in 25 words or fewer, because the site and `FEATURES.md` copy it
  ([recipes/feature-doc.md](recipes/feature-doc.md)). `FEATURES.md` holds no
  picture and never promises "everything".

## Pages an agent reads

An agent pays for every line it opens, and it follows a stale line even when it
sees that the code disagrees. So a page is true first, then short, then easy to
choose.

- **The first lines decide.** Under the title comes
  `> **Read this when** <the task>. **Not for** <the near miss>`, with a link to
  the page for the near miss. Write the task in the words of who has it.
- **One owner per fact.** Every other page links to it. If you look for the page
  that owns a fact and find two, join them.
- **Keep what the code cannot tell you**: concepts, rules that always hold, who
  decides what, limits, and reasons that are not obvious. A reason learned the
  hard way is never cut.
- **Name a list that lives in code, don't copy it.** Write the constant or the
  file that holds it. A count or a list of names stays only where a test checks
  it, or in a step of a runbook that needs it.
- **Tell today.** No history, no plan, no unit code. A change that makes a
  sentence false deletes it, it doesn't add another one after it. If a sentence
  would stop being true after a reasonable refactor, it describes one way to
  build it, not a rule.
- **One fact per line.** A search returns whole lines, so a paragraph of ten facts
  comes back whole. A table cell is a few words: longer text goes in a list.
- **A heading holds the words somebody would search.**
- **25,000 characters at most**, because one shell answer holds 30,000. Split a
  page when it holds two subjects, not to pass a number. It then becomes the door
  of a folder with its name: `mounts.md` links every page of `mounts/` and says
  when to open it. Paths stay, so old links land.
- **Every page is linked** from the door of its folder, or from
  [README.md](README.md). Root pages use capital letters, pages under `docs/` use
  kebab case.

`pnpm check:doc-refs` checks the header, the size, the links with their headings,
the doors, and that the paths, names and scripts in a page exist.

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
- A competitor's name, except on the two comparison guides of the site, where each claim links its
  official source and shows the day it was read. A real company or person in an example (mock names
  only: Harborline, Northwind, Acme, Cascadia, ledger-core, notify-relay,
  payments-api).
- A fact nobody checked.

## Examples

| Bad                                                                                                     | Good                                                                                                |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Your agents, unleashed.                                                                                 | When an agent stops, a new one takes over without you explaining anything again                     |
| Merged, one at a time                                                                                   | Nothing merges until you click Merge                                                                |
| A failing check gets fixed                                                                              | If a check fails, an agent reads the log and pushes the fix                                         |
| You stop babysitting terminals and start reviewing diffs.                                               | Run your coding agents side by side and let Goodboy pick the right model and effort for every step. |
| Runs Claude Code, Codex, Cursor, Gemini and Copilot side by side                                        | Runs the coding agents you already use, side by side                                                |
| Your tools. Your keys.                                                                                  | Connect the tools you work in and the coding agents you already pay for                             |
| It runs on your machine, against your repos.                                                            | Free on macOS and Linux.                                                                            |
| Why a monthly cap does not stop a runaway session                                                       | Why a monthly cap doesn't stop a runaway session                                                    |
| Five of seven launches used to show an empty window. Every database call ran on the thread that paints. | Fixed the window opening empty at launch.                                                           |
