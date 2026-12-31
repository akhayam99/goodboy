# Tasks and your tools

Connect your trackers and code hosts once. Their work lands in one list called Tasks, and agents can read and act on it without leaving Goodboy.

### Supported tools

Connect GitHub, GitLab, Bitbucket, Jira, Linear, Sentry and Slack in **Accounts**, a place of the rail. Slack threads have their own page, [Team](team.md). The others feed Tasks and can start a session with its brief drafted.

### Agents use your tools

Agents on any provider can read and act on the tools you connected, without holding your keys. The agent asks Goodboy over a local socket only your user can open, and Goodboy makes the call.

### Tasks

Work from one list instead of seven tabs. Issues, Sentry errors and your pull and merge requests sit together, and the header reads **Tasks**, with a chip that counts what is new. Tasks opens on everything your tools sent, yours first. **For you** in the header leaves only yours: issues and merge requests assigned to you, and GitHub or Bitbucket pull requests you wrote or review. What you starred and what is linked to your sessions counts as yours too.

#### Read the list

Tasks sit in two groups, **For you** and **Others in your projects**. In each, work in progress comes first, then what is in review, then what is to do, newest first. Each group names its total, shows its first five rows and a **Show all** row with the total.

What did not change in 60 days waits in one closed line at the end, with its count. A task of yours in progress never goes there.

Pick **Source**, **Status**, **Project** or **None** from the grouping button for another order, and **People** to come back. Goodboy keeps your choice. Tasks tied to no project sit under **No project**.

A row shows its source, key, title, status, priority and age. A column that is empty in every row is not drawn. Once the list has loaded, rows keep their order while your pointer is on it.

#### Narrow the list

The row under the title starts with the scope switch and the search and ends with filters and grouping. The **Filters** button holds:

- **Source**, with its counts
- **State**: starred, in progress, with a session, closed
- **Type**
- **Projects**

A search that is a key shows the issue found and the rows that match. **Refresh tasks** and **Manage tools** sit in the `⋯` beside the title.

A tool that didn't load, or is rate limited, says so in a notice under its group's title. It offers **Retry**, or **Reconnect** when the tool refused the key.

#### See what is new

What arrived since you last looked has a small dot before its title, and the chip counts them ("2 new"). The dots stay until you leave, and the next visit starts clean. The very first visit marks nothing. Tasks in the places rail shows a dot while something assigned to you arrived and you haven't looked yet.

#### Open an item

Click a row or press **Enter** to open it in the pane on the right, and move with **j** and **k** while the pane follows. **Open** in the pane shows it at full width, and **Back** at the top returns to the list.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-list-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-list-light.webp" alt="The Tasks page with the For you and All switch, the search box, the filter button and Group by Source, listing 10 items from Linear, GitHub, Jira, Sentry and Slack, with Linear issue CAS-231 open on the right with Start, Link to a session and its conversation">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Find any issue by code or link

Paste `HBL-412`, `#318` or a link in the search box and open the issue, even when it isn't assigned to you. It appears under **Found by search** with its full details beside it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-lookup-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-lookup-light.webp" alt="The Tasks search box holding HBL-412, with the Linear issue Retried webhooks post a second credit listed under Found by search above the Starred, Linear and Slack groups, and its details open on the right with Start, Link to a session and its conversation">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Starred issues

Star an issue from the star next to its key in the pane, or press **s** on its row, to keep it in the **Starred** group on top of Tasks. Stars belong to the workspace, not to one session.

### Start from any item

Press **Start** on an issue or an error, or **Start from HBL-412** from the row's menu. The New session draft opens with the issue picked and its brief being written. On a pull request waiting for your review, **Review pull request** starts a read-only reviewer instead.

### Link an item to a session

Attach a task to work that already exists with **Link to a session**, under the properties of the item. In a session, use **Link a task** or **L**. A link closes the task when its pull request merges, and **Don’t close** turns that into "Part of" in the pull request body. **Unlink** has an Undo for about 10 seconds.

### Trackers

Read Sentry errors with stack trace, breadcrumbs and tags inside Goodboy, and filter them by project. Comment, assign, edit and move issues in Linear and Jira the same way. Sentry stays read and start only, so Goodboy never changes a Sentry error. When the work for a Linear or Jira item ships, Next offers to move that item to Done, with Undo.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-sentry-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-sentry-light.webp" alt="Tasks grouped by source, with 7 Sentry errors above 6 Linear issues, and DuplicateChargeError: charge already captured for order open on the right, showing status Unresolved, culprit settle_batch, 42 events, 9 users, Start and a 2 frame stack trace">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Code hosts

Work on GitHub pull requests and issues, GitLab merge requests, and Bitbucket comments, approvals and merges without leaving Goodboy. GitHub and GitLab can work side by side, one for code and one for tickets.

A GitLab merge request merges from Tasks the way it does from its Branch page: with the project that owns the repository and the method that project prefers (merge, squash or rebase). When GitLab refuses, the panel stays open with the reason, and **Merge** tries again.

### Slack: what agents can do

Decide how far agents go in Slack. They follow the channels you follow in [Team](team.md#your-channels), and you set each action. **Read other public channels** opens the rest, also to replies and reactions. Reading threads is **Allowed** or **Off**, and replying and reacting are **Allowed**, **Ask first** or **Never**. A new connection starts both at **Ask first**. When your key can't reply or react, a line under the choices says that agents can't either. Agents work in public channels only, and never start new conversations or send direct messages.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-slack-permissions-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-slack-permissions-light.webp" alt="The Slack page in Accounts: Tell me when someone names me switched off, the channels #payments-oncall and #ledger-dev ticked and #releases not, and under What agents can do, Read threads in followed channels Allowed, Read other public channels Off, Reply in threads Ask first, Add reactions Allowed, then the Signature note Written with Goodboy">
</picture>

<sub>Screenshot from Goodboy 0.71.2</sub>

### Reply ready for #channel

Approve what goes out in Slack from where you already are. Under **Ask first**, the agent's reply waits in the session as a card with the message it answers and the draft. You choose **Send**, **Edit** or **Discard**. A reaction waits the same way, with its emoji.

One press sends once, even when another window or your phone presses with you. If Slack refuses, the draft stays with the reason, and with the button that helps when there is one.

If Slack doesn't answer, or something on the network answers in its place, Goodboy looks in the thread. When the message isn't there, the card says it may have been sent. You choose **Open in Slack**, **Send again** or **Discard**. Goodboy never sends it again without you.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-slack-reply-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-slack-reply-light.webp" alt="An agent chat with a card titled Reply ready for #payments-oncall, marked Needs you, quoting Omar T. and holding a drafted answer about payments-api #318 and notify-relay #57, with the buttons Send, Edit and Discard above the message box">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Slack signature

Let people in a thread see when an agent wrote a reply. Under **Signature** in the Slack settings, the note under agent messages reads "Written with Goodboy" by default, and you can change the text or switch it off. A reply you draft in Team has its own, [Sign replies](team.md#reply-and-react). **How you write**, under the signature, holds [the way your drafts are written](team.md#drafts-in-your-own-way).

### Images from your tools

See screenshots attached in Linear, Jira and GitHub inside Goodboy. Your key goes only to that tool's own image host.

### Records read the same way

Read items from any tool the same way. The header shows the tool mark, the key and the star. Beside them sit the start action, **Open** and `⋯`, which opens the item in the tool, copies the link or refreshes it. The title sits on its own line.

Under the title, the properties sit in groups: status, priority and assignee, then project and labels, then pull requests and sessions, then details. Click a value you can change, like the status or the assignee of a Linear issue, to open its menu.

The conversation ends with its reply box, **Reply on Linear** or **Reply on GitHub**. On the full page the back button reads **Back to Tasks** and leads to the list.

### Comment threads

Follow replies under the comment they answer, in Linear and GitLab, and fold long threads behind **Show earlier replies**. Press **Reply** on a comment to answer inside its thread.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-comment-threads-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/inbox-comment-threads-light.webp" alt="Three conversation panels: a GitLab merge request conversation with Robin V. and a threaded reply from Sam K., a Show 2 earlier replies fold and a Resolved thread row above Reply on GitLab, a GitHub issue conversation quoting leo-t in the Write a comment box, and a read only conversation">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>
