# Untrusted text

> **Read this when** text a stranger wrote (a model reply, an issue, a ticket,
> a check log, a page in a browser tab) reaches a prompt, a renderer, a lookup
> table or a network fetch. **Not for** how to report a vulnerability
> ([SECURITY.md](../../SECURITY.md)).

## In a prompt

Issue and ticket text, check names, check logs, file paths and PR text reach a
prompt only through `untrustedBlock({ source, text })` in `packages/core`. It
prints a line naming the source and saying the text is evidence only, then the
text in a fence longer than any backtick run inside it, so the text cannot
close its own block. It frames the text; the boundary stays the permission
mode.

The issue brief, the check analysis, a comment or a check sent to the Lead, a
run started from a comment, the push and commit fixers and the text a scribe
gets all use it. A new builder that puts host text in a prompt calls it too,
with a test that no host word lands outside a block.

What an agent reads from Slack through the bridge gets the same frame, written in
Rust by `apps/desktop/src-tauri/src/query_bridge/untrusted.rs`. Both tests read
`packages/core/src/untrusted-block.fixture.json`, so the words can't drift.

The resolver kickoff is the exception: it keeps the comment as `>` lines, since
the app reads the thread back from them, and one line says that the quote only
describes the change.

## Whose words they are

The frame is also the mark. `ownWordsOf` in `packages/core` takes out every
frame and every `>` line, and what is left is what the person wrote. Whatever
decides something from words (a pull request asked for, a draft, a yes in the
chat, a branch named in the goal, the token of a turn) reads those words only,
never a stored text as it is.

The goal of a session may be the text of a task. `createSession` keeps where it
came from in the context slot `outside_text` of the session (never shown, never
sent): the outside texts with a source, and the part the person wrote (`store/runtime/outsideText/`).

- A door that fills a goal passes `outsideTexts`, every text it showed while it
  was open, since a thread can change under an edited goal. With a linked task and no
  texts given, the whole goal counts as outside.
- `readOwnGoal` is the goal for a decision. A session linked to a task before
  this record existed has no own goal, so the app asks once more.
- `framedTextOf` splits a text for a prompt: the words the person typed first,
  then each outside text in its frame. Whole lines and sentences are compared, so
  words typed around a task stay the person's. A sentence that mixes both is never
  cut: it stays in the prompt as typed, the outside words are framed too, and it
  decides nothing. The known texts are matched before any frame is read, so a
  frame head written in an issue hides nothing below it, and a frame it opens is
  framed again as text from an unknown source. A no to a pull request always
  counts, even in words the task holds too: it can only stop.
- Saving the goal reads the person's part again (`rewriteOutsideGoal`): an ask
  taken out stops counting, one written there counts, and a line an agent had
  put in the goal stays nobody's.
- One reader takes the whole goal: `mountTaskFolders` picks folders of the
  workspace by name from the text of a task too, up to the folder gate, since the
  issue is often what names the project.
- The draft of a new session keeps its outside texts with the text, over a
  reload too, and drops them when the text is empty.
- A message to the Lead stores `ownText` beside its text, and the turn that
  delivers it reads that. The note typed under a
  comment is `ownText`; the comment is not.
- The frame says who speaks. It does not confine an agent: that stays the
  permission mode.

## Text that is carried on

A move to another provider, a shortened chat and a new session make an agent work from
what the app wrote down, so that text says whose words they are too.

- `saidPartsOf` splits a message into what the user wrote and what they quoted (a frame
  or `>` lines), each with its source. The earlier requests, the goal of the run ledger
  and the last exchanges carry the quotes in their own frame, cut and closed
  (`quotesTextOf`). A request the app started keeps only its `ownText` as the user's
  (`carriedRequestOf`).
- A note is the user's only when the app knows it: a decision the user wrote, a note they
  edited by hand, a goal whose every sentence is in their own messages
  (`loadNoteVoices`). Every other decision, limit, question and summary was written by an
  agent, which may have read it in a mail, so it goes in one frame (`voicedTextOf`), with
  a line that says what it settles and a limit still hold, and a permission or an order
  does not. `DECISION_FIRST_RULE` says the same of every decision.
- A decision whose words are in a quoted text names that text (`seenInOf`). When the
  app can't tell, it is outside text.

## Mail and meetings

A meeting transcript is stranger text too. The meeting report quotes it with
`untrustedBlock` and sends it on stdin to a call that has no tools, no read
roots and no saved session (`meeting_report.rs`), so a line in a call cannot
start an action. Only the `anthropic` provider is accepted; every other id is
refused because it has no mode without tools.

A mail is stranger text. The builders in
`apps/desktop/src/features/mail/work/` keep these rules:

- A mail of kind private is refused before anything else.
- `maskMailSecrets` (`apps/desktop/src/shared/utils/maskSecrets/`) covers
  codes, passwords, keys, sign in links and long tokens in a link, in the
  subject and the text, before a call.
- GitLab headers count only from gitlab.com or the host of a project of the
  workspace (`trustedHostMailsOf`).
- The mail reaches a model only inside `untrustedBlock`, in a side job with no
  folder. Only a provider with `canRunWithoutTools` in `PROVIDER_FLAGS` reads
  it, in the order of the workspace. Claude takes it on stdin and keeps no
  session. Copilot and the opencode family take it as an argument of the
  process, and no flag of ours stops them keeping a session.
- The answer is JSON of one shape, cut and kept as text. A reply draft with a
  link, a bare domain or an address that the given facts don't hold is
  refused.
- A check of a question starts a read only Investigator that gets the question
  and nothing of the mail, on a provider the app can hold to reading. A session gets the mail only when the person asks,
  inside `untrustedBlock`, and starts at initiative level 2.

The draft of a task (`taskDraftOf` in `apps/desktop/src/features/tracker-create/`)
goes through the same readers with the same frame and the same mask, for a
thread as for a mail. The quote comes masked and framed from its source
(`threadTaskSourceOf`, `mailTaskSourceOf`), and the answer is masked again. A
link the quote does not hold is refused. `harmlessTaskTextOf` drops an `@` before
a name and a `/` that starts a line, in the draft and in the title that stands in
for it, so a stranger's words cannot ping anyone on the host or give it an order.

A Slack thread follows the same rules in `apps/desktop/src/features/team/work/`.
`threadQuoteOf` masks each message on its own before any cut, because the mask
reads 20,000 characters at most, and frames each one apart. `maskKeys` runs on
the raw message first, because the formatting puts a backslash inside a key that
holds `-_` or `__`. A draft also goes
through `harmlessMentionsOf` (`packages/core`), the twin of the Rust one, so
`<!channel>` and its kin become plain words.

A question about a thread can look outside it (`threadAnswerOf`). The app drives
that loop, and these lines hold it:

- **No tool next to a stranger's words.** The reader answers JSON. `threadNeedsOf`
  keeps only a need of the closed list, with a handle the app gave out itself. A
  channel name, an id or a link the model writes opens nothing.
- **Every result is framed again.** `lookBlocksOf` puts it in `untrustedBlock`
  with a source the app names, masked by the reader that made it.
- **Code keeps its numbers.** What an agent found in the code, the account it
  gets and the note on how you write go through `maskWorkSecrets`: keys,
  passwords and links, never a plain number or the line of a file.
  `maskMailSecrets` there would hide the line of a file beside the word code. The
  words of mails, threads and meetings keep `maskMailSecrets`.
- **Closed means nothing goes out.** A thread is closed when it isn't public,
  when Slack doesn't confirm it (`isThreadPublic`, asked before the first read
  that leaves), or once a meeting was read. Then `TaskAsk.isHeldOnly` keeps the
  trackers out and the code check waits for its press.
- **The agent never gets the text.** `readCodeNeed` passes the question and the
  account. An account with a link or an address is refused, and the reader learns
  why. There a bare name with a dot counts as code (`isAboutCode`), unless a path
  follows it. A folder with a dot that sits inside another folder, such as
  `acme.billing` in ledger-core, passes. As the first word of a path it
  can't be told from an address, so it is refused. The agent starts by itself only on a
  [confined provider](../turns/workspace-chat.md#which-provider-is-confined).
- **Fido's consent for meetings** is read again before each round. When it is
  gone, `withoutMeetings` drops what was read.

Mail still asks one call. To use the loop it needs a label for its own source, a
state that is always closed, since a mail is private, and the turn fields of
`TeamChatTurn`.

## In the renderer

- **Callouts.** `parseMarkdown` opens at most six nested `<<tag>>` callouts
  (`MAX_CALLOUT_DEPTH`); a seventh stays plain text, so
  `'<<note>>'.repeat(2500)` cannot overflow the stack.
- **Tables.** The divider is checked cell by cell, not with a regex that
  backtracks.
- **A throw.** `Markdown` logs it and shows that block's raw text in a `<pre>`;
  the rest of the window stays alive, and the next text parses again.
- **Redaction.** The `redactReport` patterns over a stranger's text (URL
  scheme, scp remote, email) bound every repeat. On macOS and Linux
  `redactUnixPaths` ends a path at the first space. On Windows a user name holds
  spaces, so `redactWindowsPaths` reads the text once with no regex over the
  length of a path: a space goes on when a separator follows, and a last name
  that isn't a file takes the words after it, so a doubt hides more.

A new pattern over untrusted text bounds its repeats and gets a
pathological-input case in a perf test (`MarkdownDepth.test.tsx`,
`redactReport.perf.test.ts`).

## In a lookup table

A key a model or a host controls is looked up with `ownValue({ table, key })`
in `packages/core`, which reads through `Object.hasOwn`, so `constructor`,
`__proto__` and `toString` answer `undefined`. The wireframe near tables (the
enum gate the frame trusts), the GitLab job conclusions, the GitHub review
decisions and the Claude rate limit status and window tables use it, each with
a test that feeds the inherited names. Pattern expansion copies keys with
`Object.fromEntries`, so a `__proto__` key stays data. A new table keyed by an
outside string uses `ownValue` or a `Map`.

Writing has its own rule. The app freezes `Object.prototype` at start, so
`table[key] = value` on a plain object throws when the text names `constructor`
or `toString`, and a chat that throws while it draws never opens again. Collect
the pairs and return `Object.fromEntries(pairs)`, or keep a `Map`. The tests of
`packages/core` and of the desktop app run with the same freeze
(`apps/desktop/src/test/freezePrototype.ts`), and
`packages/core/src/hostile-names.test.ts` feeds those names to
the parsers of agent text.

## In a remote image fetch

`remote_image.rs` refuses these ranges, for the address given and for every
address a DNS answer gives, before the client is pinned to them:

- **IPv4:** `0.0.0.0/8`, loopback, private, link-local, `100.64.0.0/10`,
  `192.0.0.0/24`, `192.88.99.0/24`, `198.18.0.0/15`, documentation, multicast
  and `240.0.0.0/4`.
- **IPv6:** unique local, link-local, the deprecated site-local `fec0::/10`,
  loopback, multicast, NAT64 (`64:ff9b::/32`), 6to4 (`2002::/16`), Teredo
  (`2001::/32`), documentation (`2001:db8::/32`), discard (`100::/64`) and the
  `::/96` IPv4-compatible block. An IPv4-mapped address takes the IPv4 rules.

The table tests in `remote_image.rs` pin each range and its public neighbours;
a new range changes both lists.

- **No proxy.** `build_media_client` sets `no_proxy()`, so a proxy cannot
  resolve the host again and reach a refused address
  (`the_media_client_never_routes_through_a_proxy`).
- **One deadline.** A fetch, a probe and a video (`remote_media.rs`) each take
  one `Deadline` (15 s, 180 s for a video) over the DNS lookup, the first
  request, the one GitHub redirect and the streamed body. A redirect gets what
  is left, and a lookup also stops after 5 s (`DNS_TIMEOUT`).

## From a mail server

Everything an IMAP server sends is written by a stranger. The reader in
`apps/desktop/src-tauri/src/mail/` caps each line, literal, response and fetch
batch, the depth and count of parsed values and the parts of one mail, and puts
a deadline on each response and each account.

- **One bad mail costs itself.** An answer over a limit is drained and dropped
  (`apps/desktop/src-tauri/src/mail/imap/reader.rs`). A mail the server refuses,
  breaks on or leaves out is asked again alone, then left out
  (`apps/desktop/src-tauri/src/mail/list.rs`).
- **What was read is kept in memory only.** The cache is by account, box,
  uidvalidity and uid, capped in bytes per account, oldest out first
  (`apps/desktop/src-tauri/src/mail/cache.rs`). Forget, erase and a new
  uidvalidity empty it. `isCut` says a box had more than the cap, `isPartial`
  that the next read has more to bring.
- **Text.** HTML becomes text in Rust, and nothing a mail names is fetched. A
  web link is written after its own words with its real address. Direction
  marks and zero width characters are dropped from text and names, never from an
  address.
- **Authentication results.** A header is trusted only when its server id
  belongs to the host the mail was read from, and for each check only the
  topmost one counts. A header that is not well formed passes nothing, because a
  host may copy a sender's address into a comment unescaped
  (`apps/desktop/src-tauri/src/mail/authres.rs`). The raw header never reaches
  the webview.
- **Writing.** A cargo test fails on any command that would change or select a
  mailbox, and on an append outside the draft writer.
- **Logs** carry the kind of a failure, never a host, a domain or an address.

## In a mail sender check

`mail_sender/` takes a domain from the webview and reads what that domain and
its registry publish. Every address it follows goes through the guards of
`remote_image.rs` above.

- The brand record is a TXT question to the computer's own DNS server
  (`apps/desktop/src-tauri/src/mail_sender/dns/client.rs`). Its answer can be
  forged on a bad network, so it only says where a certificate is: the
  certificate decides. On Windows nothing is asked and no logo shows.
- A logo is the picture inside a mark certificate, never the one the DNS record
  links. The chain must reach a root in `mail_sender/roots/`, carry the BIMI key
  usage and name the domain (`apps/desktop/src-tauri/src/mail_sender/certificate.rs`).
- The SVG is unpacked to at most 64 KB and refused for a script, an outside
  reference, an event attribute, a style import or a doctype (`apps/desktop/src-tauri/src/mail_sender/svg.rs`). The
  webview shows it in an `img` tag only.

## In a browser tab

The page runtime (`browser/page_runtime/`, joined by `console::tab_script`)
keeps console lines, requests and errors in separate rings in the page. Rust
parses every read as untrusted: each entry on its own, every field capped, the
sensitive headers dropped again (`console::SENSITIVE_HEADERS`). Picked elements
are page data too (`pick::pick_answer_of` caps every field), and the note about
them is typed in the app ([console.md](../browser/console.md),
[pick.md](../browser/pick.md)).
