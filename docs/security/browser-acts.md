# What an agent can press in a lent tab

> **Read this when** you change what the Scout can click, type or attach in a
> lent tab, what is refused even with a yes, or when it asks. **Not for**
> reading a tab ([browser-tabs.md](browser-tabs.md)) or the card and the lines a
> person sees ([doors.md](../browser/doors.md#click-and-type)).

A tab lent for a site carries the act right (`begin_lend`, macOS only), and it
ends with the lend. Only the Scout of an Auto tree can use it: `click`, `type`,
`choose`, `enter`, `attach` and `scroll` (`browser/act/`, `platform/web_act.rs`,
`query_bridge/browser_act.rs`). No verb takes an address, and only `attach`
takes a path.

Rust decides every act from facts the page script reports. The script
(`browser/act/act.js`) runs in its own content world of the main frame, gets its
arguments as arguments and never in its source, and keeps its refs in its own
closure, so a page script can read or change none of it. It reaches into a frame
only when the frame is of the same origin as the page, also when both set
`document.domain`, and the same rules read through it.

## The checks, in order

Each is pinned by a test in `browser::act` or `browser::site_answers`.

1. A turn of ours, a registered session, the Scout role, the lend, the act
   right, a live tab.
2. The origin before the act, and not a sign in page (a listed host, a host or
   path named after a sign in, or a visible password field).
3. A live element.
4. The never list, then the ask rule.
5. The same facts again, in the same call that acts.
6. The origin after.

The log line of an act holds the run, session, tab, origin and kind, never a
label, a value or a text.

## Never, even with a yes

Password, card, code and one time fields; a click on a file input; links to
another origin; new tabs and downloads; passkey requests; disabled or covered
elements.

## Which yes the lend has

- The app window names why a tab is lent (`start`: by hand or an earlier yes)
  and whether the card was the wide one (`isCovered`).
- Rust checks an earlier yes against the answers it keeps itself, one for each
  session and exact origin (`browser/site_answers.rs`). A wide start needs a
  wide yes, a narrow one never becomes wide, and a no ends both
  (`site-refused`).
- `browser_cover_end` makes open lends and the kept answers narrow again when
  the level goes below 5. A no ends every lend the session has on that site.

## When it asks under the wide yes

Only a closed list asks (`is_covered`, `browser/act/cover.rs`,
`cover_words.rs`). The words are read from the seen and the accessible name, the
address and the box around the element, in six languages.

- **The list**: a press that pays or buys, deletes or removes, signs in or gives
  access, merges, changes who can see something, invites, or sends people a
  message or a mail.
- **Another language**, or letters outside the Latin alphabet: asks, whatever
  the element is, because the list cannot be read there. Only a plain link and a
  click in a text field do not.
- **A bare word of consent**, or several joined ("Agree and continue"): asks
  unless a dialog around it says, in words the list can read, what it agrees to
  (`consent_words.rs`). A dialog that only asks "Are you sure?" or only warns
  says nothing. One that says there is no way back, or whose own text has a sign
  of money or access, always asks.
- **A button with no name, or with an unknown one**: pressed. One with no name
  asks in a dialog that only asks for a yes.
- **Continue, Next and theirs**: run without a question only on a page that was
  read whole and shows no sign of money or access, tells no result for others
  ("will be deleted", "anyone with the link"), no word of the closed list beside
  them, no heavy address and no lone email, phone or username field
  (`going_on.rs`, `reading.js`, `signs.js`).
- **Submit, Finish and Done**: ask beside a sign of money or a frame of another
  site in their form. A short name that commits ("Confirm booking") asks beside
  an amount, and a button whose own name holds an amount always asks.

These are lists of words: a page that says a heavy thing in words they do not
know is pressed without a question, and `tests/gate_pages.json` names known
ones. For these rules Goodboy reads the visible text of the page, up to 20,000
characters, when the act is judged and again right before the press, keeps none
of it, and stops the act when a sign or an amount changed. The question quotes
at most 80 characters of the page, to the person and never to the agent.

## When it asks without the wide yes

Anything that can save, send, buy, delete or sign in asks first, and so does
every button whose words are not known to be harmless (`press_words.rs`). A
plain link inside the site opens.

An ask is answered in the app only, on the lend line or on the row of the Scout.
It outlives the turn that opened it, and ends with the answer, Stop, a
navigation, a visit to another site or the lend.

## Typing

- Typing never empties a field. One that holds text or a picture is left alone
  until the act says to add or to replace, emptying it or replacing a picture
  always asks, and the mask of a secret is never written over it.
- The answer of an act on a field carries what the field holds, redacted like a
  page read, or says that it was not read, and nothing for a secret field.
- Text is refused when `redact_text` changes it, and when it is longer than 200
  characters in a line or 5,000 in a longer field, or 2,000 and 60,000 under the
  wide yes.
- Without the wide yes a text of more than 200 characters asks first, and so
  does one that takes the lend past 1,000 characters nobody was asked about
  (`is_long_typing`), except in a single line search box. The reason: a page can
  read each letter before anything is sent.

## Attaching a file

- **Which file**: a regular file inside a mount or the artifacts of the turn's
  own session, or one the person attached to a message of it
  (`browser/act/files.rs`, `query_bridge/session_files.rs`).
- **A folder project**: when the turn works in the folder of a folder project, it
  takes a file of that one folder too. A turn of a session with no mount that
  works in the session's own folder takes a file of that
  (`query_bridge/own_folder.rs`).
- **Folders that stay closed**: another project of the workspace, also one inside
  that folder, a folder above, the home folder, a folder that is a link and
  Goodboy's own data. Rust keeps the folder a turn was started in and compares it
  with the projects of the workspace at each call, so a project that was removed
  or moved is closed.
- **Refused**: `..`, a link or an alias, a file with a second hard link, a
  hidden file or folder, `.git`, a name that looks secret, a text that
  `redact_text` changes, and more than 10 MB a file or 25 MB and 10 files a
  call. The checks and the read use one open handle.
- **The question** comes once with every name, size and folder, and the yes
  holds only for those same files. It judges the form of the file field itself,
  also when the act names its label or the zone around it.
- **A page that makes its file field only at a press**: the act presses that
  button, menu entry, link or box and answers the page's file chooser with copies of the approved files,
  kept in an owner-only folder in the system's temporary folder. The folder is
  removed at once when the page took nothing, else a day later, at a start of
  the app or at the next such upload (`browser/act/handed.rs`,
  `platform/web_chooser.rs`). A button of the closed list above is never pressed
  for this.
- **Whose chooser**: the files go only to a chooser that a frame of the lent
  site opened, by WebKit's own record of that frame. The person's own click in
  the tab always opens their own panel, with none of the agent's files
  (`platform/person_press.rs`).
