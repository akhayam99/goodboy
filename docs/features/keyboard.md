# Keyboard and terminal

Drive Goodboy from the keyboard, run a shell in the session's worktree, and open the code in your own editor. Files and terminals sit next to the session, so you rarely leave the app to check on them.

### Terminal

Open a real login shell in the workspace folder or any linked worktree.

#### Open a terminal

- On any page, **Terminal** at the foot of the right rail, **⌃** with the backtick key shows or hides the Terminal dock. In a session it opens on the session's worktree. Anywhere else it opens in the workspace folder.
- The dock stays open as you move between pages. Each session keeps its own terminals running while you are away. The rail button shows how many run.
- The worktree menu and ⌘K **Open <repo · branch> in terminal** open that worktree in the dock.
- **File › New Terminal** and ⌘K **New terminal** add a fresh tab in the dock, on the active worktree or on the workspace folder when the session has no branch.
- Drag a shell tab to reorder it, out of the strip to split it into a new Terminal panel beside or below, or onto another strip to join it. You can have three Terminal panels. **Split right**, **Split down** and ⌘K do the same without the mouse, or press Shift+Enter on a tab, choose with the arrows, then Enter. ⌘Z undoes it. Each Terminal panel then moves like any other panel, and its + adds a shell to that panel.
- **⌘T** adds a tab in place. **+** opens a picker of folders and existing worktrees, one row each with the project and the branch. Type to filter.
- Drag a dock tab to the foot of the page to run it under the page, on any page. The preview shows the final layout before you let go, **Esc** puts everything back and **⌘Z** undoes the move. With the keyboard, focus the tab, press **Enter**, walk the targets with the arrow keys and press **Enter** again.
- In the dock the header has one scope picker (project, then branch). **+** adds a tab in the current scope.

In a terminal on a Mac, **⌘←** and **⌘→** jump to the start and end of the line. **⌥←** and **⌥→** move by word. **⌘⌫** clears to the start of the line. **⌥⌫** deletes the word before the cursor. Accented letters type and move one column at a time. A shell that sets its own language keeps it.

A terminal stays alive when you switch tabs or move it between the dock and the page. Nothing replays, and a tab you left keeps receiving output. A suggestion, an error or a command that ended with the app shows over the top of the terminal. The terminal never changes size while you type. Text uses JetBrains Mono, which ships with the app. If text still looks broken, turn on **Settings › This Mac › Editor, terminal, git › Draw it in a simpler way**. It draws text without the graphics card.

The exit status comes from a small hook a zsh terminal adds when it starts. Your own shell files and hooks are never changed, and other shells show no status.

#### The tab strip

- The **⋯** menu holds **Send last output**, **Rename**, **Split right**, **Split down**, **Copy path** and **Close tab**. A right click on a tab opens the same rows for that tab. Once the shell ended, **Restart** takes the first place.
- **Send last output** attaches the end of the tab's scrollback to the session's composer. It is sent only when you send.
- Selecting text in a terminal shows **Add to message**, which attaches just the selection the same way.
- Each terminal tab starts with a status dot. Hover a tab to see what runs, the folder, the branch and its ports. A click on a port opens localhost in the session's browser, **⌘-click** in your own. Only TCP ports are detected.

#### Run a script

- **Run**, in the bottom-right corner of the terminal, opens the Run menu: the scripts of the folder in groups, each with its state. Picking one opens a new tab and starts the script ([Run a script](#run-a-script)).
- The first port the script opens shows in the browser beside the session, once per run. The browser names where it came from, for example **from dev in payments-api**. If a browser tab is already on that port, nothing opens.
- If the script opens no port within 30 seconds, the tab's dot asks for you and its hover says so. A script that exits with an error shows its exit code and the last lines of output.

#### Close a tab

- Typing `exit` closes the tab. The next New terminal is a new tab with an empty prompt.
- **⌘W** closes one thing per press and never quits Goodboy. It asks first while a command runs. On a session with nothing left to close, it closes the session and lands on Home.
- In the drawer, **⌘W** doesn't close the last idle shell. The drawer closes and the shell keeps running with its scrollback.

#### Keys inside a terminal

| Key                 | What it does                                                                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **⌘⇧[** and **⌘⇧]** | Previous and next tab, while a terminal or its tab strip has focus.                                                                          |
| **⌃1** to **⌃9**    | Select tab N (**Ctrl+Shift+1** to **9** off macOS). On a terminal with tabs a digit past the last tab does nothing. Never sent to the shell. |
| **F2**              | Rename the focused tab.                                                                                                                      |
| **⌘F**              | Find in the scrollback, with the same bar as a page. It counts the matches.                                                                  |

#### Reload and restart

- Shells survive a reload. The tabs come back in the same order with the same active tab.
- A restart reopens each tab on its folder with the saved scrollback, up to 256 KiB per tab. Goodboy keeps it in the app data in files only you can read, with keys and tokens masked, and deletes it after a week if the tab never comes back.
- The tab shows the line "Session restored. The previous process ended." It also says so when the folder is gone.

#### What a tab runs

- A tab whose shell runs a process shows it next to its title, such as `pnpm test` or `vite --port 4310`. The question when you close that tab names the same process.
- When Goodboy quits with a process running in a terminal, the tab comes back with a strip above it, "pnpm dev ended when the app quit". A crash or an update that ends Goodboy does the same.
- **Run it again** on the strip types the command and presses Enter. **Dismiss** closes it. The strip shows on the first launch after the quit only.
- **Restart** on a tab that exited by itself runs the command typed in it again. A tab that failed to open, or whose last command was `exit`, restarts empty.

#### Dot and file paths

When a command that ran for more than ten seconds ends while the terminal dock is closed, **Terminal** on the right rail gets a dot ("pnpm test finished after 42s"). The dot doesn't say whether the command passed.

A file path in a terminal's output is underlined, with or without a line and column, such as `src/billing/rounding.ts:42:13`.

- **⌘-click** (Ctrl-click off macOS) opens it in your editor at that line. A plain click stays a selection.
- A path that climbs out of the terminal's worktree opens nothing and says so.
- With no editor found, the file opens in Files at that line.

### Keyboard shortcuts, back and forward

Move through Goodboy, change a shortcut and stop an agent without leaving the keyboard. **⌘/** opens the full list.

Keys on this page are the Mac keys. On Linux, ⌘ reads as Ctrl, and a few chords differ: a **⌘⌥** key is **Ctrl+Shift+Alt** with the same letter or digit.

#### Move around

| Key                | What it does                                                                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **⌘⌥** + a letter  | Opens a view.                                                                                                                                   |
| **⌘⌥C**            | The session's Context tab.                                                                                                                      |
| **⌘⌥F**            | The Changes tab of the session's branch, or the session's file versions when it has no branch. On a pull request page, that page's Changes tab. |
| **⌘⌥X**            | The same Changes tab, on All files.                                                                                                             |
| **⌘⌥A**            | The list of runs of the session.                                                                                                                |
| **⌘⌥W**            | The same: Runs opens the list of runs.                                                                                                          |
| **⌘1** to **⌘9**   | Switch workspaces.                                                                                                                              |
| **⌃1** to **⌃8**   | Open Home, Board, Tasks, Chat, Calendar, Workspace, Accounts and Settings. **Ctrl+Shift+1** to **8** off macOS.                                 |
| **⌃9** and **⌃0**  | Open Mail and Team. **Ctrl+Shift+9** and **0** off macOS.                                                                                       |
| **⌘[** and **⌘]**  | Back and Forward through the last 50 places of this window. Opening or closing a tool is not a place, so they never open or close one.          |
| **⌘↑** and **Esc** | Do what the back button of a session page does. On a session tab ⌘↑ goes to Home and Esc does nothing. A workflow goes to the list.             |
| **⌥⌘↓**            | The next session that needs you.                                                                                                                |
| **⌘⇧M**            | The message box's model picker. **⌘⇧E** opens it on the effort row, **⌘⇧P** opens the permission chip, or the level chip on a Lead.             |
| **⌘⇧K**            | The pen: opens your notes under the search, with the cursor in the box. **Ctrl+Shift+K** off macOS.                                             |

#### Reload

- **⌘R** reloads the place you are on, never the whole app. In the Browser it reloads the tab. In a session it refreshes its projects, branches and pull requests. On Mail it reads your mailboxes again.
- **View › Reload Goodboy** reloads Goodboy and has no key. The window comes back on the same page. In the Browser, when it has the keyboard, it reloads the tab without cache instead.

#### Keys in a list

- **J** and **↓** go to the next row, **K** and **↑** to the one before, **Enter** opens the row in focus. This holds in Tasks, Mail, Team, Notifications, Chat, Runs, Artifacts, Workflows, Terminal and Monitoring. The Board takes **J** and **K** beside its arrows.
- **/** goes to the search of a list that has one: Tasks, Team, the Run menu, Chat, Ports and the archived chats.
- The letters type in a field and in a terminal, and wait while a dialog or a panel is open over the list.

#### Keys on a move

- On a session's Overview, **Enter** runs the verb of the move in front, the one with the filled button. Its tooltip shows the key.
- **J** and **K** go from move to move. **Enter** then runs the verb that has the focus.
- **S** puts the move with the focus, or the move in front, out of the way, as Not now does. **⌘Z** brings it back.
- These keys type in a field and in a terminal, and do nothing while a page covers the session.

#### Tools in the dock

A tool opened by its key or from the right rail opens in the dock beside the page. **⌃`** opens Terminal. **⌘L** opens Ask beside the page.

- **⌘W** closes the tool in front first, then goes up one level.

#### Learn the keys

The Keyboard shortcuts page groups the keys by where they work: Everywhere, Go to a page, Sessions, Lists, Terminal, Review and the app window. The groups sit side by side, three columns when the page is wide and fewer when it is narrow. Each row is the action and its keys.

When a change gives two actions the same keys in the same place, each row says so once under its name, for example **Also: Runs**. Keys that act in another place, such as the terminal tab digits, stay quiet.

**?** opens and closes Help from any page, unless the cursor is in a text field or the terminal. Help lists the keys of the page you are on and links to **All shortcuts**.

The field above the list searches by action or key. Type `cmd shift f` or the glyphs. Groups with no match go away while you search.

#### Change a shortcut

1. Open **Settings › This Mac › Keyboard shortcuts**.
2. Press **Change** on a row, then the new keys. **Esc** cancels.
3. **Reset** puts one row back. Recording the default chord does the same.

A line above the list names the shortcut that holds the chord, and refuses three things.

- A chord a shortcut in the same place already holds.
- A system chord (**⌘Q**, **⌘C** and the like).
- A key with no modifier.

The menu bar keys, the message keys, **Esc**, plain list keys and the digit rows stay as they are. Tooltips and field hints follow a change. The Guide text keeps the default until the next launch.

#### Find in a page

- **⌘F** finds in the page you are on. A small bar opens at the top right with the cursor in it, and the page does not move. **⌘⇧F** searches all of Goodboy instead.
- The bar says **No match** or how many there are, as in **2 of 6**. **Enter** or **⌘G** goes to the next match, **⇧Enter** or **⇧⌘G** to the previous one, and **Esc** closes the bar. **⌘G** does nothing while no bar is open.
- The terminal and the Browser open the same bar, with **Find in scrollback** and **Find in this tab** in the field. **⌘F** in the field selects its text again.
- Opening a hit from Search leaves the same bar on the page with that word in it, and you can edit the word.

#### Fold a column

- **⌘B** shows and hides the sidebar, with its sessions.
- **⌥⌘B** folds the column inside the page you are on. The places rail never folds.
- That column is the Session pages column, the Chat and Terminal lists, the Guide chapters, the changelog versions or the Settings scopes.
- Each page remembers it. On a page with no inner column the key does nothing.

#### Undo, Esc and panels

- On the Commits page, **⌘Z** undoes a local commit edit and **⌘⇧Z** redoes it. Text fields keep their own undo.
- On Home, **⌘Z** brings back the card you hid last, and each press goes one step further back.
- Tooltips, the Guide, field hints and the key caps under a composer all read their keys from one list, so a key is spelled once. The key caps show while the box is empty and has the focus, and go at the first letter.
- **Esc** closes the dialog or preview in front.
- While an agent runs and nothing else is open, **Esc** twice stops it. The first press says "Esc again to stop" beside the Stop button for three seconds. In Chat and Ask, **Esc** twice in the box stops the reply the same way, and **Send** is back. A changed stop key works there too.
- In a session, **Esc** in a box with text leaves the box and keeps your text. A further **Esc** closes the panel on the right, then does what the back row above the page does. On the Overview it does nothing.
- **⌘⇧W** closes the panel that has the focus, even with the keyboard in a terminal. With the page focused it closes the panel on the right. Off macOS it is **Ctrl+F4**.
- **⌘⇧Enter** maximizes the panel that has the focus, and restores it on the next press. It is in the View menu.
- **Tab** reaches the head of a panel. **Enter** or **Space** lifts it, the arrow keys and **Tab** walk the places in screen order and read each one aloud, **Enter** drops it there and **Esc** cancels. **⇧Enter** on a tab of a cell lifts that tool alone.
- **⌘⌥←** and **⌘⌥→** focus the previous and next session when several sessions are open side by side. **⌘⇧W** and **⌘⇧Enter** close and maximize the session pane that has the focus. Tab to a pane's grip and press an arrow key to swap it with its neighbor on that side. Or press **Enter** there to lift it. **Tab** and the arrow keys walk the places that can take it, and an arrow goes to the nearest one that way. Each place is read aloud. **Enter** drops it and **Esc** cancels and gives the focus back. **⌘Z** undoes the drop, and says so when the panes changed since.
- **F6** moves the focus to the next panel: the page, a tool shown between the sessions, the detail, then each open tool. **⇧F6** goes back.
- With two tools open, **⌘K** has **Move Terminal panel…** for each one. It lists only the places that keep the page its room. With two sessions side by side it has **Move** and the session name for each one, and lists the places by the sentence the drag shows. A maximized panel says **Restore to move this panel** first. **Reset panel layout** is always there. It shows the sidebar and puts every panel back where it opens, with **Undo** in the toast.

#### The Mac menu bar

On a Mac the menu bar carries the same keys.

- File: New Session, New Chat, New Terminal, New Workspace, Close (**⌘W**) and Close the panel (**⌘⇧W**).
- File: Search Everything (**⌘⇧F**). Edit: Find (**⌘F**).
- View: Show or Hide the Sidebar (**⌘B**), Search or Run, Reset Panel Layout, zoom, Reload (**⌘R**) and Reload Goodboy.
- Go: Back and Forward, then Home, Board, Tasks, Workflows, Chat, Calendar, Workspace, Accounts, Impact and Notifications. After a separator, Show or Hide Terminal and Show or Hide Browser.
- Help: Guide, What's New, Keyboard Shortcuts and Report a Bug.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/keyboard-shortcuts-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/keyboard-shortcuts-light.webp" alt="The Keyboard shortcuts page in Settings with a Search by action or key box and the groups Everywhere, Go to a page, Terminal, Sessions and Review, with Search or run on ⌘K, Find on ⌘F, Search everything on ⌘⇧F and a ^ number key for each page from Home to Settings">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Run a script

Pin the scripts you use and run them from the terminal.

- Open the Run menu from **Run** in the corner of the terminal, or with ⌘⌥S. The key opens the terminal first when it is closed.
- Scripts are grouped by where they come from: **Pinned** first, then `package.json`, `Makefile`, `justfile` and the other manifests, then **Saved commands**.
- Each row shows the script's name, its command and its state: running, passed or failed, with the time of the last run.
- **Run** or **Stop** and **Pin** or **Unpin** sit on the right of each row. Stop ends a running service with Ctrl-C.
- Type to search the name or the command. The arrows move, Enter runs, **/** goes back to the search, **P** pins and **X** stops.
- A running service shows its port as a link, for example **:5173**. Click it to open the page beside the session, or ⌘-click to open your browser. A service that is not running shows the port its script names.
- A long list of packages shows the first few open and the rest folded. Click a package to open it. Searching opens them all.
- After a restart, the top of the menu offers **Start 2 services that were running**, with **Dismiss**. **Run all services** shows only in a session, with no search typed and more than one service among the pinned and saved scripts, and starts those that are not running. **Save a command** adds one of your own.
- With no session, the dock terminal of a workspace folder has the same menu. A script opens a new terminal tab in that folder with the command typed and ready.
- A script runs in a terminal on the branch you are on, with its output there. A script you type by hand shows in the menu too.
- A script that ends while you are in another session raises a toast, "Check posting drift failed in ledger-core", with **Open output**.

### Open in editor

Jump into VS Code, Cursor, Zed, the JetBrains IDEs, Sublime Text, Vim or Neovim, at the worktree or the file.

- In **Settings › This Mac › Editor, terminal, git**, **Open with** picks the editor, the terminal app and the browser that links and artifacts open in.
- **Open in external terminal** sits in the menus of a session, a branch folder, a worktree and a folder in Files. It opens the folder in Terminal.app, iTerm, Warp or Ghostty, whichever are installed. Linux uses the system terminal.
- A file path with a line number in a terminal opens at that line in your editor. `code -g`, `zed` and `subl` take `file:line:col`. The JetBrains IDEs take `--line` and `--column`.

### Explore

Browse the session folder as a file tree on the **Changes** page of a branch. **All files** beside **Changed** swaps the list of changed files for the whole folder, and **⌘⌥X** opens it there.

- A changed file carries a letter and its line counts. An unchanged file is muted.
- A click on a changed file scrolls to its diff. A click on an unchanged file reads it in place, with its line count, **Open in editor** and **Back to the changes**.
- The filter field searches the loaded and changed files. **Hide files** folds the list, and **F** or **/** bring it back.
- A branch with no change says **No changes against main** and offers **All files**.

### Browser

Open your dev server, a port or a link beside the session or on a page of its own, without leaving Goodboy.

#### Open the browser

- **Browser** at the foot of the right rail, or Go › **Show or Hide Browser**, shows or hides the browser beside the work, on any page. Its tooltip counts the open tabs.
- In a session the browser holds that session's tabs. On the Board, Home, Calendar and every other page it holds the workspace's own tabs, one set per workspace, kept across a restart. Opening a session never closes them, and they are back when you leave it.
- No agent sees a workspace tab. **Select an element** stays off there, since no Lead takes it.
- In a narrow window the right rail keeps its icons only, with the names in the tooltips. The Browser then opens over the page, behind a veil. A click on the veil or **⌘⇧W** closes it.

#### The address bar

- The tabs sit in one row with Back, Forward and Reload, and the page sits right under it, edge to edge.
- Pins come first as square icons. The other tabs show their icon and title. When the titles do not fit, every tab becomes a square icon and its name shows on hover. The shown tab keeps its title. When even the icons do not fit, the row scrolls with a fade at its edges. No tab ever hides behind a menu.
- While you edit the address, the field takes more room and the tabs fall back to icons. They return to their titles when you leave the field.
- The shown tab is the address bar. It shows the page, not its address: the icon, the title and the host. Click it, or press **⌘L**, to see the full address selected and type a new one. **Esc** puts the title back.
- At the end of the row sit **Select an element** and **Console**, side by side. Each action has one button.
- Type an address and press **Enter** to open it beside the session, or **⌘Enter** to open it in your browser. A localhost address opens your dev server.
- Type a word to find a tab of any session, a project pin or a page this session visited. Words are never searched on the web.
- Type the path of a local page, image or PDF, like `~/harborline/plan.html`, to open it in a tab. Reload reads the file again. The page reads only the files in its folder and the folders under it. A missing file, a folder or another kind of file says why under the address. A link or a page never opens a local file.
- While a page loads, Reload becomes **Stop**. A page that never finishes says so after 30 seconds. **Back** and **Forward** turn off when there is nothing behind or ahead.
- The arrow beside the address opens the page menu: **Add to message**, **Pin** or **Unpin**, This tab, Develop and **Clear data**. A right click on a tab opens the same tab verbs for that tab, with **Close tab** in place of This tab, and **Pin** only on the shown tab. Clear data holds **Clear data of** the site and, last, **Clear every site in** the workspace. This tab holds Copy address, Duplicate, Open in your browser and Close tab. Develop holds the widths and, on macOS, **Inspect in Safari** and **Show site data**.

#### Let the Lead work in a tab

- Ask the Lead for something in the browser. Its card opens the site beside the chat with one click, and a Scout starts there. From level 2, your yes holds for that site until the session ends. At level 5 the card covers the whole job: clicking, typing, attaching files, saving and posting on that site. This works on macOS.
- The line under the address says whose turn it is and what the Scout did last, with **Take back**.
- On a sign-in page it says "Your turn: sign in or open another page". You sign in, the Scout never does. Until then the session needs you, as it does for a question.
- When a button says that it pays, deletes, merges, shares, signs in or messages people, the line and the agent's row in the chat ask you, and the question waits. Below level 5 it asks before every save too.
- It also asks before it says yes to a box that only says "Are you sure?" or that speaks of money or access, and before **Continue** on such a page. A button with an amount on it asks too. Goodboy looks for words it knows, in six languages, so it doesn't catch everything.
- The buttons read **Let it press** or **Don't press**, **Let it write** or **Don't write**, **Let it pick** or **Don't pick**. The line shows the page's own words and fields as plain text.
- The Scout can also attach files of the session, and the ask names each one. Its row says **Uploading 4 files** until the page has them, or why they did not arrive. When the page stays the same while the Scout waits, the row says **Nothing new on the page for 4 minutes**.
- While an ask waits, the control keeps an outline in the page. The ask also shows in Needs you, on the session, in the Home widget and in the sidebar count, with **Open the tab**.
- When your yes could not press, the line says why. When the Scout stops waiting, it says that nothing was pressed.
- The Scout works only while its tab is on screen. When it is not, the Scout's row in the chat reads "Paused: the tab isn't on screen", with **Show the tab**.
- A lent tab carries a dot in the Lead's colour. The Lead's agents never see your other tabs, and keys and tokens are hidden from what they read.
- The Scout waits while the tab is on another site. The tab is yours again when you take it back, when the Lead finishes or stops, or when you close the tab or the session.

#### Clear the cache or a site

- **⇧-click** Reload, or **View › Reload Goodboy** while the browser has the keys, loads the page again and skips the cache.
- **Clear data of** the site and **Clear every site in** the workspace are the places to clear. Each asks first. Off macOS only the second shows.
- Clearing a site removes the cookies, storage, cache and service workers of the shown tab's site, and it signs you out of it. When the tab went through a sign-in on another site, the confirm lists that site and clears it too. Clearing every site removes the data of every site in this workspace.
- Open tabs close and reopen, so text not saved in a form is lost. The line under the address says what was cleared, how many sites went and how many open tabs reloaded signed out. It says **Nothing left to clear** when there was nothing. **Dismiss** hides it, and showing another tab hides it too. A dev build says it cleared its own data, not the installed app's. If it fails, the page stays and the line says why.
- Off macOS the row clears every site in the browser of this workspace, and the line does not count them.
- **Develop › Show site data** lists every site that keeps data in this workspace and what it keeps. The tab's own site says **This tab** and its sign-in says **Sign-in for this tab**. **Clear** on a site asks on that row, then signs you out of every app that uses it. The tab reloads only when the site is its own or its sign-in. If it fails, the site stays in the list and the line under the address says why. It shows on a Mac where each workspace keeps its own data.

#### Links

- Goodboy opens these beside the session: a terminal's port, a running Service's port, a link in a conversation, a decision or an artifact, and a web address in a terminal. The tab already on that page is shown when there is one. Sign-in and connect links keep opening your own browser.
- **⌘-click** opens your own browser instead.
- **Settings › This Mac › Editor, terminal, git › Open with › Links in a session** picks where a plain click goes: **In Goodboy** or **In your browser**.
- A terminal with no session sends its links to your own browser.

#### Send a page to the agent

- **Add to message** puts the text you see on the page on the message box as a chip with the title, the site and the word count. It also sits in the right-click menu of a tab, and **⌘⇧S** does the same for the shown tab.
- The page is read when you press it, never before. Nothing goes to the agent until you send the message, and the × on the chip takes it away.
- A page over 60,000 characters is cut, and the text says so at the end. A key or a token in the text is hidden.
- A failure says why under the address row, with **Retry**.

#### Point at part of a page

- **Select an element**, the button before Console in the pane, or **⌘⇧C** turns the pointer into a crosshair, and the page says "Select an element".
- The part under the pointer gets an outline with its name and size. On your dev server the name is the component.
- Click it and the message box opens under the address row, addressed to the Lead of the tab's session. **⇧-click** adds more parts, up to four.
- Type a note, attach files and choose the model, then press **Send** or **Enter**. The Lead gets the parts and the note, and you stay on the page. **Esc** leaves and sends nothing.
- The Lead gets the address, the part's text, its HTML up to 4,000 characters, a few styles and its picture. On a dev server this session runs, it also gets the file and line. A key or a token is hidden.
- The **To** chip names the Lead. With more than one Lead in the session, it is a menu. With none, **Send** starts one.
- A line under the address row says the Lead has it, and offers **Retry** when it was not saved and **Undo** until the Lead reads it.

#### Browser keys

While the browser is on screen, its keys are the ones every browser uses.

| Key                 | What it does                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------- |
| **⌘L**              | Go to the address.                                                                        |
| **⌘T**              | Open a new tab.                                                                           |
| **⌘W**              | Close the shown tab. With no tab left it closes the browser. A pin is never closed by it. |
| **⌘⇧T**             | Reopen the last tab you closed, up to five.                                               |
| **⌘⇧[** and **⌘⇧]** | Step through the tabs.                                                                    |
| **⌘D**              | Pin or unpin the shown tab.                                                               |
| **⌘⇧S**             | Send the page to the agent.                                                               |
| **⌘F**              | Find text in the page.                                                                    |
| **⌘⇧J**             | Open or close the console.                                                                |
| **⌘⇧C**             | Select an element on the page.                                                            |

Elsewhere these keep their other meaning, so ⌘L stays Ask and ⌘F finds in the page you are on. Click into the page and the page keeps the keys. Click the address row or a tab to give them back.

The find bar sits under the address row, on the right. It says **No match** or the count, as in **1 of 6**. **Enter** or **⌘G** goes to the next match and **⇧Enter** or **⇧⌘G** to the previous one. **Esc** or the close button closes the bar.

#### Console

**Console** or **⌘⇧J** opens the console in a dock beside the page: below it in the Browser pane. The same button or key closes it, and so does **Esc** while you are in the dock or on the button. Esc inside the page itself stays with the page. The icon in the dock's head moves it to the other side, and its edge drags to resize it. Each place keeps its own side and size. In a narrow pane the dock always sits below.

**Console** lists what the page logged, with its errors, and **Network** the requests. It starts over at every load. **Clear** empties the list you see, and **Send to** the agent puts the log and the failed requests on the message box as one file you can remove.

#### Network

**Network** is a table of the requests of the load: method, path, status, type, size, time and a waterfall bar. In a narrow panel the waterfall, size, type and time leave first, so the path stays readable. The type list above it keeps one kind (Fetch, Doc, JS, CSS, Img, WebSocket and event streams). **Failed only** keeps the requests that failed, and the search field matches path, method and status. The line under the table counts the requests you see, their size and how long the page took to load.

Click a request to open it: its **Response**, its **Payload**, its **Headers** and its **Timing**, with the time spent waiting and downloading when the page reports it. Below the page the request opens beside the table; right of the page it takes the table's place. **Esc** or the back arrow returns to the table where you left it, and **↑** and **↓** step through the requests the filters keep. **Send request** puts the request on the message of the agent the button names, as a file you can remove. Authorization and cookie headers are never read, so they never reach an agent. Nothing goes until you send.

The page's own address has no status: the browser doesn't report it.

#### Errors

When the page fails, a red count shows on **Console**: thrown errors, promises without a catch, errors the page logs and failed requests. Warnings don't count, and with no error there is no count. The count is for the tab you see. Click **Console** to open the dock on **Errors**, a tab that exists only while there are errors.

Each error shows once, with how many times it happened, when first and when last. Click it to see its stack. Lines from files in the session's worktree, served by a dev server on one of its ports, show their path in color. **Send** puts one error on the message of the agent the button names, **Send all to** puts them all, as a file you can remove. Nothing goes until you send.

#### Tabs and sites

- Tabs belong to the session. Pin a tab to keep it in every session of the project. Tabs close when the session is archived.
- **⌘K** lists the tabs of every session in the workspace and the pins. Pick one to show it.
- A window a page opens, like the one of **Continue with Google**, is a tab in front, beside the page. On macOS it closes by itself when you finish there, and the page is back, signed in. When a page asks for a window Goodboy can't open, the line under the address says why.
- Each workspace keeps its own cookies and site data, so a sign-in never shows in another workspace. Switching workspace closes the other one's tabs, and they reopen at their address when you show them.
- On a Mac with Touch ID, a site can make a passkey in a tab: the Mac asks for a touch and names the site. Later a touch signs you in. With more than one account, the line above the tab asks which one. A site that asks again after you cancelled twice gets no system prompt: the line above the tab offers **Ask again**.
- A passkey made here stays on this Mac and works in every workspace. A passkey saved in iCloud, another browser, a phone or a security key does not open here: the line above the tab says so. Press **Skip passkey**, then choose another way to sign in on the page.
- After you skip a passkey at Google and sign in another way, the line above the tab offers **Add passkey**. It opens the passkey page of your Google account in the same tab. **Dismiss** closes the offer for good.
- **Develop › Show site data** lists the passkeys made here, with the site, the account and the date. **Remove** asks on that row. The site still lists the passkey, so keep another way to sign in there.
- A tab hidden for 10 minutes closes its page and keeps its address and title in the list. A window keeps four live tabs, and a fifth closes the one hidden longest. A tab you are looking at never closes.

## Under the hood

This part is for contributors and agents who change the feature.

- Passkeys: `browser/passkey_ceremony.rs` answers a tab's request with a key from `platform/passkey_enclave.rs`, and `passkey_store.rs` keeps the list. `BrowserPasskeyNotice` draws the line above the tab and `PasskeyRow` the row in `SiteDataPanel`. `passkey_tests.rs`, `passkeyWatchScript.test.ts` and `siteData.test.tsx` cover them.
- Find bar: one `FindBar` primitive in `packages/ui` (pill, field, `findSummaryOf` count, previous, next, close, `popover-in` on mount, three placements: `window`, `pane`, `inline`) serves three hosts. The page is `FindSession`, with state in `store/slices/search-index`: `openViewFind`, `typeViewFind`, `stepViewFind`, `stopViewFind`. The terminal is `TerminalFindBar`. The Browser is `BrowserFindBar` with `useFindInPage`. `find.view` goes to `useFindShortcut`: a focused terminal keeps it, then the topmost `useFindClaim` (the Browser), else `openViewFind`. `findStepKey` reads `find.next` and `find.previous` in the Browser and terminal fields, and `FindInViewController` registers them only while a page bar is open. `browser_find` returns `isFound`, `count` and `index` from `window.find` and a text count of the visible page (`find.rs`). `findRouting.test.tsx` and `FindInViewController.test.tsx` cover the routing and the bar.
- Terminal dock: ``⌃` `` (`terminal.studio`) runs `toggleTerminalDock` and passes `shouldFocusFirst`: an open Terminal without the focus gets it, a focused one closes. Off a session page it opens `openWorkspaceTerminal`, a drawer with `sessionId: null`. [terminal.md](../navigation/terminal.md) owns the Terminal panel.
- Tools: no shortcut id switches a face: `session.desk` is gone from the registry and the menu, and a saved override for it is dropped (`overrides.test.ts`). `closeCurrentLevel` (⌘W) closes the tool in front before it goes up.
- Moving a panel: `DockPanelHead` is focusable (`Move {title}`) and lifts through `DockDragSource.onLift`. `useDockDrag.lift` starts the drag, `useDockDragKeys` walks and drops, `dockZoneStepOf` orders the cards, and the one `DropLiveRegion` (`data-drop-live`) says the lift, each target and the drop. `moveShellPanel` focuses the moved head with `focusPanelHead`. A session pane lifts from `StageCellGrip` through `usePaneDrag.lift`, which draws every target from `paneMarksOf`, steps with `paneMarkStepOf` and drops through the same `commit` as the pointer. `stagePaneEntries` builds the palette step from the same marks. A maximized dock panel gets `DOCK_RESTORE_SOURCE` (keyboard only). `panelFocusRingOf` holds the staged tools and `stepPanelFocus` reads the focus from the DOM. `useDockDragKeys.test.ts`, `DockGridKeys.test.tsx` and `shellFocus.test.ts` cover each key.
- Process on a tab: `terminal_list_live` returns `foregroundCommand`, shaped by `foregroundLabelOf`. `terminalCommandOf` is the fallback.
- Terminal size: one tab has one PTY size, so a tab never shows in two panes. `createTerminalDriver` sends sizes through `createResizeQueue`, one `terminal_resize` at a time. It skips a size the PTY already has. It drops a measure that a newer one replaced while a call ran. A resize that lands before the PTY opens fails with `not_open`, so the fit after the first output sends the size again.
- Exit status: `terminal_shell_hook.rs` writes zsh startup files under the app data `shell-integration/zsh` and points `ZDOTDIR` there. They source the user's own files. The hook runs under `emulate -L zsh`, appends to `precmd_functions` and `preexec_functions` and survives `setopt nounset`. Preexec keeps the command line, precmd prints `ESC ] 633;D;<code>;<command> BEL`. `terminal_exit_mark.rs` reads the mark, `terminal_list_live` returns `lastExitCode` and `lastExitCommand`, the status never comes from typed keys. The hook has no switch any more. A stored `terminal.exitStatus` of `false` is still read by Rust and keeps it off.
- Terminal kept alive: `TerminalPane` passes `isKeptAlive`. `terminalInstanceCache` then keeps one `TerminalInstance` per terminal id. A tab switch moves its host element into the new container. `attach` fits and refreshes the atlas, and no snapshot is read.
- The instance keeps its output and exit listeners while detached. `TerminalPane` sweeps the cache against `liveTerminalIdsOf` whenever the tabs change, so a closed tab frees its terminal. A panel without `isKeptAlive`, such as the provider login, builds and disposes as before.
- Terminal overlay: `TerminalPane` draws the open error, the ended command strip and its `lead` in an absolute stack above the panel. The drawer passes its command suggestion as `lead`. None of them changes the row count.
- Terminal renderer: the WebGL addon loads after the first `open`. `clearTextureAtlas` runs when a font loads, the window turns visible, the pixel ratio changes, the terminal is reattached or the theme changes (`watchTerminalAtlas`, `watchTerminalFit`).
- The setting is `terminal.plainRenderer`, read by `useTerminalRenderer`. Only `true` turns the addon off, live. `LazyGenericTerminalPanel` waits for `loadTerminalFont` before the first panel mounts.
- Terminal font: `JetBrainsMono-latin-400.woff2` and `-700.woff2` sit in `apps/desktop/src/assets/fonts`, declared in `styles.css`, with the licence beside them and in `THIRD_PARTY_NOTICES.md`. The cursor blinks and an inactive one is an outline.
- Linux chords: a registry test fails any ⌘⌥ entry without its Ctrl+Shift+Alt chord.
- Help key: `help.toggle` (`shift+Slash`, `yieldsToText`) is bound in `useAppShortcuts` and shows under Everywhere. `formatCombo` draws it as **?**. `pageKeysOf` in `features/help` picks the entries of the scopes that belong to the current page.
- Shortcuts page: `shortcutDomainOf` gives every registry id one domain, `SHORTCUT_DOMAINS` names them and `shortcutDomainRows` folds the workspace and terminal tab digits into one row each. `alsoOf` lists the other ids that read the same glyphs. `shortcutRowsMatching` and `isShortcutQueryMatch` filter the rows, and a modifier word reads as its glyph. The Guide list is `GUIDE_SHORTCUTS` in `ShortcutsExtra`.
- Changed shortcuts: the local setting `shortcuts.overrides`, by registry id.
- One spelling per key: hints read the shortcut registry through the `shortcut` prop or `shortcutGlyphs`.
- Stop the running agent: the registry id is `agent.stop`. The session composer registers it (`useEscapeStop`); `AgentComposer` (Chat and Ask) reads it in its own field. Both arm through `useEscapeArm`. The field yields to a menu, a popover or a hover surface (`isEscapeTakenAbove`); `keys.rows.tsx` walks the order in Ask.
- Running agents: ⌘⌥A and ⌘⌥W both open Runs (`openToolPane`, `lens.workflows`), which opens the list of runs.
- Reload where you are: `view.reload` runs `reloadWhereYouAre`, which picks one surface registered with `useReloadSurface` (`pickReloadSurface`). `app.reload` reloads the window. `scopedReload.test.tsx` pins both.
- Browser: the pane is the `browser` drawer kind in `features/browser/`, and [browser.md](../browser.md#the-pane) owns the address rule, the live tabs and the overlay rule.
- Browser doors: [browser.md](../browser.md#doors) owns `openInBrowser`, the click rule, the peek and the `browser.address` scope beside `ask.open`.
- Add to message: `sendPageToAgent` reads through `browser_page_text` and queues the file for the agent `useHandOutputToAgent` names; [browser.md](../browser.md#doors) owns the rule and `browser.sendToAgent` is the key.
- Browser console: `useConsoleEntries` pulls `browser_console_read`, and `applyConsoleRead` keeps the latest cursor. `BrowserToolsDock` places the dock, and `browserToolsDockPref` keeps its side and size per surface. `BrowserConsole` draws the console list, and `consoleAttachmentOf` the file. `NetworkTab` draws the request table (`networkRowsOf` filters it, `networkSummaryOf` writes the line under it) and `NetworkDetail` one request; `requestAttachmentOf` writes its file and `isHiddenHeader` keeps sensitive headers out of both. `consoleCounts` owns every count, the red one on Console (`BrowserToolsCapsule`) included, and `useBrowserTools` opens and closes the dock. `errorGroupsOf` groups the errors, `sourceFileOf` maps a frame to a worktree file, `ErrorsTab` draws them and `errorsAttachmentOf` writes the file. [browser.md](../browser.md#console) owns the hook, the read and the caps. `browser.console` is the key.
- Pick an element: `useElementPick` drives `browser_pick` (`page_runtime/pick.js`), `PickToLeadField` draws the message box. `pickedAttachmentsOf` builds the `elementAttachmentOf` files with the `browser_element_snapshot` picture. `sendToLead` or `startNewLead` delivers them and `BrowserLeadLine` shows the answer. [browser.md](../browser.md#pick-an-element) owns the runtime, the read and the caps. `browser.pick` is the key; `pick.test.tsx` covers the flow.
- Files: the Changes page switches between **Changed** and **All files** (`useChangesMode`); the file chord opens it on All files.

- Context entry: `openContextDrawer` defaults to Goal; `withoutRemovedPages` restores former Context addresses beside Overview.

- Places rail: `apps/desktop/src/App.tsx` supplies `AppShell.leftRail` without a fold control; `apps/desktop/src/app/components/ShellLeft/index.tsx` keeps it visible beside the page.
- Move keys: `useMoveKeys` runs on the Overview column. Enter is `list.open` and clicks the `data-move-verb` button of `data-move-primary`, and declines when it is disabled. S is `move.notNow` and calls the `onNotNow` of the card's menu target, with its Undo. J and K reuse `useRowFocusKeys` on `data-move-verb`. Both keys wait unless `isOverviewShown`. The `list` scope entries live in `listShortcuts.ts`.
- List keys: `useListKeys` follows a selected row (Tasks, Notifications). `useRowFocusKeys` moves the focus between the rows of a list with no selected row (Chat, Runs, Artifacts, Workflows, Terminal, Monitoring). The Board reads the same registry entries inside `useBoardArrowKeys`.
- The pen shortcut: `capture.open` lives in `CAPTURE_SHORTCUTS` in `apps/desktop/src/shared/keyboard/captureShortcuts.ts`, merged by `pageShortcuts.ts`. `PenButton` binds it with `useShortcut`, and the panel itself is open or closed in the store (`openNotes`, `closeNotes`). `PAGE_KEY_IDS` carries it out of a browser page and `isTerminalAppChord` out of a terminal. `captureShortcuts.test.ts` pins the combos.
