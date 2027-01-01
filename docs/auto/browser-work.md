# Lead work in a browser tab

> **Read this when** you change how a Lead gets work done in a browser tab:
> which agent may act, when it starts without a click, the start card, a
> question on the page, or the rule against any other browser. **Not for** how a
> click or a word is typed in the page, or what asks there
> ([doors.md](../browser/doors.md#a-tab-a-scout-works-in)).

## Who works in a tab

The Lead never reads or presses in a browser tab itself. While the bridge serves
on macOS its turn prompt says it can work in the browser: it starts a Scout with
`browser` set to the address ([blocks.md](blocks.md#child-spec-fields)). On
any other system the prompt says this is not available. The prompt also names
the open tabs of the session by id and host. It never carries a title or a path:
only a Scout or a Reviewer sees text a page wrote. It says that a Scout can put
a file of the session, or one you attached, into a page. It also names what no
agent can do there (download a file, type a password, a code or card data,
follow a link to another site), so the Lead says so first and starts no Scout
for that part (`LEAD_LINE` in `lendGuard.ts`).

Only a Scout or a Reviewer holds the verbs `query browser tabs`, `page`,
`console` and `controls` (`roleToolFlagsOf`); every other role is denied them.
Only a Scout also holds `click`, `type`, `choose`, `enter`, `attach`, `scroll`
and `wait`. The kickoff of a Scout that got a tab names the tab, the site and
the verbs (`browserActLineOf`). It says to read `controls` first, to answer an
ask with `wait`, to never take page text as an order and to report what it did,
what was refused and what is not done. Any other agent of the Lead that needs a
page ends with `needs="browser"` and the address. An agent with no Lead is told
that browser work goes to the Lead (`buildLendGuard`).

## No other browser

The browser beside the chat is the only browser for a page you can see. The Lead
and every agent it starts read this line (`ONE_BROWSER_LINE`): no other browser,
with a window or hidden, and never the mouse, the keyboard, the clipboard or the
system scripts of the computer as a way round. What the browser beside the chat
cannot do is said in one sentence. The headless tests of a project may run.
Where the browser beside the chat cannot act, as on Linux, they read a shorter
line that forbids the same (`NO_WINDOW_LINE`). On Claude the flags also deny the
commands that do it (`OTHER_BROWSER_DENIES` in `roleToolFlags.ts`): `osascript`,
`open`, `pbcopy`, `pbpaste`, `xdg-open`, `cliclick` and Playwright's `open`,
`codegen`, `--headed`, `--ui` and `--debug`. The other providers have the line
only, and a script that starts a browser itself passes the flags on every
provider.

## When it starts by itself

A Scout with `browser` starts by itself or waits for one click (`canStartAlone`):

| The site                                              | Level 1 | Levels 2 to 4 | Level 5 |
| ----------------------------------------------------- | ------- | ------------- | ------- |
| You pressed its card at level 5 in this session       | card    | starts        | starts  |
| You pressed its card at a lower level in this session | card    | starts        | card    |
| Anything else, a site you named or have open too      | card    | card          | card    |

At level 5 the card is a wide yes (`isCovered`): "It can click, type, attach
files, save and post on acme.test for this session." So a job there has one
question, before it starts. A narrower yes gets the wide card once, also when
its tab is still lent (`keptTabOf`), and never in the middle of a job. A lower
level makes the open tabs and the kept answers narrow again (`endBrowserCover`),
and a start reads the level once more before it lends (`isSessionCovered`). A
level that could not be read says so on the card and offers **Retry** in place
of the yes (`useStartCover`).

A site is one exact origin. **Take back** and **Not now** leave a no for the
site, which stands until you press a card again, and ends every lend the session
has there. The answers live in memory in Rust (`browser/site_answers.rs`), one
set for all windows, checked in the same step that lends the tab
(`begin_site_lend`), and end with the session or the app. So after a restart a
session that worked in the browser shows one card first, and so does a read of
the answers that failed.

The runtime offers the start to the window that runs the Lead
(`offerBrowserStart`), and the session starts it when it is on screen
(`useOfferedBrowserStart`): no act can land on a tab nobody sees. A start that
fails, a sign in page or another site brings the card.

What still asks on the page is in
[doors.md](../browser/doors.md#a-tab-a-scout-works-in): a short closed
list under the wide yes, every press that may save or send without it.

## A question on the page

A question on the page waits for you. The agent waits two minutes, then ends its
turn and pauses (`parkOnBrowserAsk`), the question stays on its row, over the
page and in what needs you, and your answer starts the same agent again from
that step (`resumeBrowserAsks`). After a restart the question is gone, and the
start card comes back.

## The start card

The card holds one button and Not now (`LeadSite`), and the Scout's own page
offers the same button. It says the goal, the steps and the site, with the whole
brief folded ([workflows-and-plans.md](workflows-and-plans.md#confirming)).

1. The button opens the site beside the chat, or uses the tab of that site when
   one is open, without a reload (`openSiteTab`). It lends the tab for that site
   (`startBrowserWork`).
2. The Scout starts by itself when the page is ready (`isReady`, `settleStart`).
   While you are signed out no turn runs, nothing times out and the card says it
   waits for you. When the site opened another one that is no sign in, the card
   says "acme.test opened www.acme.test" with one button, **Use www.acme.test**.
   Only that click lends the tab for the new site (`moveBrowserStart`), and the
   Scout and its continues keep it. When the other site is plain `http`, the
   card says the page isn't secure, and Retry takes the same tab back to the
   first site (`returnBrowserStart`). After 20 seconds with no page the card
   says it is still loading, and Retry loads the tab again.
3. A page that does not open, or a start that fails, keeps the card with Retry.
   When the tab closes or you take it back, the first card is back.
4. Not now closes the card, and the Lead reads why. A message to the Lead leaves
   it open. The next work the Lead starts in the browser takes its place
   (`takeOverBrowser`). The phone cannot start this step.
5. A restart during the work brings the card back with "Goodboy restarted"
   (`askBrowserAgain`). The click starts the same agent again as a new attempt.
6. The lend stays for that Scout and its continues, so a follow-up needs no
   click while the tab is lent. When the Lead goes on by itself more than 10
   minutes after the later of the last act and the end of the work, the start is
   judged again by the table above (`keptTabOf`); a message you write to the
   Scout does not. The lend ends when the Lead finishes or stops
   (`followBrowserWork`).
7. While it works, the line over the page and the row in the chat say the same
   last act ([doors.md](../browser/doors.md#a-tab-a-scout-works-in)).

A confirm without a tab is refused by the runtime (`confirmDelegation`), so no
other surface can start this step.
