# Terminal commands by voice

> **Read this when** you change what Fido may type into a terminal tab, how it
> knows what a tab does, or which tab it picks. **Not for** the terminal itself,
> see [navigation/terminal.md](../../navigation/terminal.md).

## What a tab does

The terminal tab in front is `frontTerminalOf`: the docked tab, the focused
panel of a split, or the tab `shownTerminalOf` gives, the function the panel
itself selects with. The screen default, `look.terminal`, `terminal.closeTab`
and the tab index all read it, so two open tabs with none picked still have a
tab in front. `terminalSelection` is written only by a restore, so nothing may
read it alone.

What a tab does comes from `terminalFacts`, a cache `refreshTerminalFacts` fills
from `terminal_list_live` and `terminal_snapshot`, in the `prepare` of each
terminal command and before a terminal look. `terminalWaitOf` reads a fact as
`atPrompt`, `running`, `waiting` with the last line as the question, `secret`,
`ended` or `unknown`. `secret` is the echo off with line input
(`terminal_input_mode.rs`), or a last line that asks for a password, a token or
a passphrase. That line is read before every other answer, the idle shell
included, where it must end with a colon or a question mark so a prompt like
`secrets >` stays `atPrompt`. No command types into a `secret` tab. A fact whose
foreground or echo flag came back null is `unknown`, never `atPrompt`: a command
opens another tab, and a key or an answer refuses with the words of
`terminalUnreadOf`, at the plan and again at the yes. Ctrl C alone types
nothing, so it stays possible there behind its card. A shell can ask by itself
at start (an update, `[Y/n]`): no program runs in front, yet the tab is
`waiting`, so a key answers it and a command opens another tab.

## Keys, answers and new tabs

- `terminal.press` takes keys from a closed set (`terminalKeysOf`), at most six.
  It runs at once when the person said the key and the tab is `waiting` and on
  screen (`isTabOnScreen`). Ctrl C, a tab that is not `waiting`, a tab that is
  not on screen and a key the person did not say ask first. That last rule is
  `gateStep`: a command that declares `isSaid` and gets false asks, in a clean
  conversation too. `startPlan` puts the words of the person on its `PlanRun` as
  `said`, so the fast lane answers `isSaid` like the loop does. The card of a
  tab that is not on screen names the tab and its question. A key the person
  said goes at once to the tab on screen after a read of outside text too:
  `isSaid` compares the raw sentence, never the corrected one (`areKeysSaid`),
  whole keys in the order asked, never their bytes, so "press down" does not say
  Esc. A sentence that negates the key ("non premere y", "don't press y") does
  not count.
- `terminal.answer` types one short line and Enter. It is `confirm` whatever the
  phrase says, and refuses a shell at its prompt.
- The question a program printed is text from outside. `quote` names it and
  `gateStep` keeps it on the step as `quoted`. `stepResultOf` then marks the
  result untrusted, so the loop fences it, and sets `isTainted` before the round
  that reads it. The memory and the failure reason say `a question` in its place
  (`unquotedOf`), so a plan no model read after leaves no taint.
- Both keep the tab, the state and the question in `seen`, read the fact again
  at the yes and refuse with `TERMINAL_MOVED` when one changed. After the write
  `settleTerminalOutput` waits for new output, at most ten short polls.
- `terminal.newTab` opens in the place `terminalPlaceOf` gives: the terminal in
  front when the phrase names no other session, else the session.

## A spoken shell command

`terminal.run` is `confirm` through its declared risk, whatever the phrase says,
and has no undo. Its card shows the exact line and the folder, and `seen` holds
the place, the mount, the folder and the line, so a changed place, mount or
saved script refuses. The line is one line of text: an empty one or one with a
control character fails the step. `terminalRunTargetOf` picks the place. The tab
in front takes the line when its shell is at the prompt and the phrase names no
project, and the card says where that tab was opened, because the shell may have
moved since. That write starts with a line kill, so characters already typed at
the prompt are not joined to the command. A busy tab in front gives a fresh tab
of the same owner. A named project gives its mount in the session, or its own
folder in the workspace terminal when no session mounts it. A saved script of
that project whose name equals the spoken line wins and runs through
`startScriptRun` like `script.run`.
