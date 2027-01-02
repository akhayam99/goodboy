# Switch between tasks

Move between the tasks of a workspace without losing your place, and see from any screen which one needs you.

### Sessions

The sidebar lists the workspace's sessions on every screen. **Pinned** sessions come first, then **Sessions**: the others, the newest activity first. A session you pinned is not listed twice, and the list scrolls on its own while Settings and your name stay in view. **⌘B** shows or hides the sidebar.

- A row that needs you has a yellow dot, a running row has a blue one, and a broken row keeps its red mark. The number on **Board** is the one place that counts what needs you.
- Click a row to open it on its Overview, Option-click to open it beside the one you are in, or drag it into the stage.
- Press the arrow keys to move through the places, the pinned sessions, the open ones and the foot.
- To search by title, press **⌘K**. Archived sessions are on the Board.

#### Keys for places

- **⌘N** opens New session. Its row sits under the workspace switcher at the top of the sidebar, and an icon in the top bar takes its place while the sidebar is hidden.
- **⌘⇧H** opens the Board.
- **⌘O** opens the workspace switcher, and **⌘1** to **⌘9** switch workspaces.
- **⌘,** opens Settings, which sits at the foot of the sidebar.

#### Move between sessions

- **⌘⇧[** and **⌘⇧]** go to the previous and next session, pinned first, then by state.
- **Control+Tab** flips through recent sessions without the list.
- The funnel in the Board header sorts, groups and filters the sessions of the board.
- You can pick several sessions and archive, restore or delete them on the Board: see [the board](board.md#bulk-select).

### Pin a session to keep it at the top

Keep the sessions you return to at the top of the sidebar. **Pin session** in the session's action menu, or in **⌘K**, moves the session to the **Pinned** section of the sidebar, which ignores sort and filters. **Unpin session** puts it back. Drag a pinned session to move it, or press Shift+Return on it. Pinned sessions keep their order on the Board. Right click a row in the sidebar, or press Shift+F10, to open the same menu there.

You can also drag a row. The row follows the pointer, and the others move aside to open its new place. Drop it in **Pinned** to pin it, higher or lower to reorder it, or in **Sessions** to unpin it. While the pointer is over the sidebar, the sidebar takes the drop. Move it out over the page and the drag opens the session beside the current one, as it always did. With the keyboard, press Shift+Return on a row, choose a place with the arrow keys, press Return to drop and Escape to cancel. ⌘Z undoes the drop, and a drop that cannot be saved leaves the row where it was.

### Open sessions side by side

Drag a session from the sidebar, the Board or a list to the side of the one you are in, and it opens beside it. Up to four sessions fit, as long as each keeps room to read. Press Option and Return in the palette, or Option-click a sidebar row, to open beside without the mouse.

While you drag, thin lines mark only the places that work, and only the ones near the pointer. Two panes side by side share one line in the gap between them. The middle of a pane shows the session you drag in its place, and ⌘Z brings the old one back. The panes already there slide aside to the size the drop will give, and one outline fills the room. Esc, or leaving the page, puts everything back.

Drag a pane by its head to move it the same way, or focus its grip and press an arrow key to swap it with the neighbor on that side. Close a pane and ⌘Z brings it back. The session keeps running. Opening beside, swapping and closing show no toast: the panes already show what changed.

The pane that has the focus has a quiet outline. With two sessions on the page, the title of the one you last used stays dark, and a new terminal or browser tab belongs to it. A maximized session shows a Restore icon in its head, and moving to another session or page puts the others back. A click that replaces the pane you are in can be undone with ⌘Z too, and a change that cannot happen says why in a short line over the panes.

**Terminal** and **Browser** go beside a session too, even when one session is open. Drag the tool by its head, or its button at the foot of the window, to the left or the top of the page, or choose **Move** in its menu. A session has **Move** in its own menu while it shares the page. Double click the line between two panes to give them the same size.

The **Board**, **Tasks**, **Chat**, **Mail**, **Team** and **Calendar** go beside a session as well, or beside each other. Drag the sidebar row, Option-click it, or right click it and choose **Open beside**. A card you click opens in the pane of the session and the Board stays. A page opened from the sidebar takes the focus if it is already there, else it opens full and your panes wait.

When the window is too narrow for the panes, the one you are in fills the page and a row above it names the others. Click a name to change pane. They all come back when there is room again.

### Now pill

See what's running from any screen. The pill in the top bar counts the sessions and scripts running, and draws only a faint ring when nothing does. While a call is transcribed it shows the time too. It never says what needs you, because the number on **Board** does that.

A click opens a list. Each running row opens its session and says what its agent is doing, with the same line as its Board card. Below that come the ports in use and your iPhone. The ports row opens **Monitoring**, and the iPhone row opens its settings.

Beside the pill, one ring per provider fills with how much of the plan is used. A click lists the limits of each one, and a row opens that provider's page in **Accounts**. Spend is in **Impact**.

#### Sessions that need you

- An amber number on **Board** in the sidebar counts them. It turns red when one of them is broken, and it shows 9+ above nine. The top bar doesn't repeat the number.
- **⌥⌘↓** goes to the next one. Click the number for the board, where what needs you leads **Running**.
- The count ignores the project filter, so a session in another project is still counted.
- A run that stopped, paused at its limit or waits for you to continue counts like a question does. So do a Lead waiting for your OK and a Slack reply waiting for approval.
- A reply to read or an approval to merge shows only a quiet gray dot, not a number.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/switch-now-chip-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/switch-now-chip-light.webp" alt="The top bar chip 2 running opened into the panel Now in Harborline over the Board: Running 2 with Speed up the payout export for large merchants and Nightly reconciliation before the Monday close, each with agent running, and a This Mac group showing iPhone, Not paired, while Board in the places rail carries the amber 2 of the sessions that need you">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Notifications

Catch up in one place. Each notice, from a pull request opened to a session near its limit, goes to a list behind the bell.

#### The list

- **Needs action** shows only what you still owe. A retry or an update stays there until it resolves or you delete it.
- When you use a link such as Open spend or Open Checks, from the row or from the toast, the notice is marked Opened and read and leaves that list at once.
- Opening the bell marks nothing read. A row is read after a second on screen, and **Mark all as read** clears the rest of the list you're looking at, for this workspace or all workspaces.
- An unread row has a small dot, amber when a retry waits on it. The bell shows how many unread errors, warnings and Slack threads that name you wait, counting every row and not only the ones loaded, and shows 9+ above nine. An information row arrives read and never counts, apart from a Slack thread that names you. A success is a short toast and writes no row.
- The same problem shows once. When an error happens again, it updates its row and brings it back unread, so a loop never fills the list. The same error on two sessions stays two rows.
- A toast and its rows are one thing. An error toast stays, with Retry and no timeout, and a problem that repeats is still one toast. The close button only hides it, the row stays unread in the bell, and the bell is where the count lives.
- The toast goes away by itself when its rows are read, resolved or swept. A Retry that completes resolves the rows and removes the toast in one step. If a Retry fails, or a resolve can't be written, the toast and the row stay in place and show the error.
- A notice ends by itself when its cause is gone. That covers a retry that outlived the app, a resume its agent finished, a replaced summary notice and an archived session.
- A push, a branch clean-up, a sign-in or a budget error stays until you retry it or read it. Mark as unread brings any row back.
- On the first run after the update, errors and warnings older than two weeks are read. They stay under **All**.
- **Open all notifications** at the foot of the list opens the Notifications page, with **All**, **Unread** and **Needs action** as one switch. Esc, Back or any other destination leaves it.
- With more than one workspace the bell has **This workspace** and **All workspaces**, and the second shows how many sessions need you in the other workspaces.

#### Open the item

The bell, the toast and the Notifications page open the same place, and the button names it: Open agent, Open Questions, Open Comments, Open Changes, Open Checks, Open run, Open the Lead, Open branch, Open pull request (Open merge request on GitLab) or Open session. It opens the notification's own workspace first, in the window that shows it.

#### When something fails

An error from an action always offers a way out:

- A failed push offers **Retry push** and says your work is still on the branch.
- A rejected sign-in offers **Reconnect** with the tool's name.
- A missing editor opens Settings.
- A settings save that failed says nothing was changed.

#### While you are away

You can leave agents working and look away. While no Goodboy window is in front, the app icon shows how many sessions need you across all your workspaces, and the number clears as you answer them.

A system banner also appears when a session starts to wait on a question, a permission, a plan approval, a browser tab, an agent error, a failed push or failing checks. You get one banner per session and reason, titled with the session, and a click opens that session. Three or more within 30 seconds become one banner for the workspace.

The first time something waits while you're away, a toast asks once whether to turn banners on. **Settings › This Mac › Look and alerts** holds two switches, **Banner** and **Number on the Dock icon**. Both are local to this Mac, and nothing is sent anywhere.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/switch-notifications-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/switch-notifications-light.webp" alt="The Notifications page for Harborline on All, 6 notifications and 2 unread: Pull request opened, Session reached 80% of its cap, Handoff degraded, 1 session folder left on disk, Branch moved outside Goodboy and Codex connected, with Mark all as read and a More menu, and the All, Unread and Needs action filters">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Open in new window

Give each workspace its own window, so switching doesn't interrupt running agents. After a reload or an update, every window comes back on the screen it showed.

If you close a window while its agents work, Goodboy asks once with **Stop 2 agents** or **Cancel**. An agent that doesn't stop says so, with **Close anyway**. On a Mac the main window hides instead of closing, so agents keep working, and the dock icon brings it back.

**Quit Goodboy** in the menu bar and ⌘Q ask too when agents work, in any window: **Stop 3 agents and quit** or **Cancel**. Your agents wait with **Continue** when you are back. With no agent at work Goodboy quits at once. Quit from the Dock doesn't ask yet, and a log out, a shutdown or an update never waits for an answer.

Switching workspace or disconnecting one stops its agents the way **Stop** does. On return each one reads **Stopped by you** with **Continue**, and nothing half done reads Done. If an agent doesn't stop, you stay where you are. Nothing is switched or disconnected, a warning says so, and you can stop the agent and try again.
