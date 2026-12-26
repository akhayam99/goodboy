# Review and resolve on the Branch page

The Branch page holds one branch, with its pull request, review comments, changed files, commits and checks. You can read your own diff, let an agent turn review comments into commits and send everything back with one push. It works the same on GitHub, GitLab and Bitbucket.

### Resolve

Turn review comments into commits without writing the fixes yourself. Check the comments you want and press **Fix**. One agent works through them in its own copy of the branch and ends each one with a fix, a reply or a question. You accept, edit or skip each result, and nothing leaves your machine until you push.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-resolve-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-resolve-light.webp" alt="The Review tab of the Branch page for PR #318 with Open 8 and Resolved 1, the Fixing 4 of 4 chip and the Answer button, and the comments grouped as Needs you 5, Working and Done, each with its state at the right">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Bulk actions

Handle many comments at once.

- **Fix comments** counts and selects every open comment, and lists each one by its text.
- **Use the recommended answers** answers the agent's open questions in one go.
- **Apply fix** takes every waiting fix. **Undo** is right there afterwards for pull request comments.

### Review sources

The Review section lists pull request comments and your own notes together. Each row is a button that shows the author and age, then `path:line`, then the comment. A **Draft** chip and the source switch show only while the list mixes notes and host threads.

The Open and Resolved switch shows a count on each side, and its Open count is the one the Comments tab shows. A bot comment shows as its first plain line, without headings, HTML comments, severity badges or boilerplate.

One header button follows the state: **Fix N threads**, **Apply N fixes**, **Push N commits**, **Request review** or, on GitHub, **Ask omar-t again**. A line at the end of the list counts unpushed commits.

#### The comment drawer

Open a comment to read it in the drawer beside the list, the same way a failing check opens the Debugger. The drawer shows the code around the line, then the comment and its thread, then its actions.

- **Fix** is the primary action, with **Reply** and **Skip** beside it, each with its key (F, R, S).
- A `⋯` shows only when two or more rarer verbs remain.
- J and K, or the arrow keys, move to the next or previous comment. Escape closes the drawer on the row you were on.
- When a verb fails, the reason shows under the actions and the button reads **Retry**.

The open comment survives a refresh of the list and a window reload. Reading and replying work on every host. A Bitbucket thread stays open because Bitbucket can't resolve it.

### Comment states

See what each comment needs next. The list groups comments under **Needs you**, **Working**, **Done** and **Left open**, and each comment names its state, such as **Question**, **Fix ready** or **Failed**. If the reviewer edits a comment after the agent drafted an answer, you choose whether to redraft or keep the draft.

#### Broad comments

A broad comment asks for a run, not a quick fix. A comment counts as broad when it shows two of three signs: it asks for a rethink, it names other files or routes, or it is long.

- Its drawer says why and leads with **Start a run**, and **Fix as one change** moves to the `⋯`.
- Every open comment has **Start a run** in its `⋯`.
- **Fix N comments** counts only the small comments. A line under it says **1 comment suggests a run**, with **Start a run** beside it.
- When only broad comments are left, the header leads with **Start a run**.

#### Comments in a run

A comment a run works on reads **In a run** with the run's word, such as **In a run · Working**, and its row names the run. Its drawer shows the run with **Open run** and says that nothing is posted while the run works.

**Fix** and **Skip** stay out until the run ends, so one comment never has two agents. If the reviewer edits the comment meanwhile, it reads **In a run · Changed**. The run keeps its text until you pick **Send the new text to the run** or **Keep the run as it is**.

Nothing closes when a run ends. Each comment of the run reads **Run finished** and waits for you, one at a time. A note shows what the run did, with **Resolve note** and **Keep open**, and **Reopen** afterwards.

A host comment shows the reply the Lead wrote, which you can edit, with **Reply and resolve on GitHub**, or on GitLab. On Bitbucket the button is **Reply on Bitbucket**, and it leaves the thread open. The reply goes out only once the run's commits are on origin.

When a run stops or fails, its comments are open again with **The run stopped. Nothing was resolved.** and **Open run**.

#### Send to Lead

To give an open Lead on the same branch one more open comment, pick **Send to Lead** in the comment's `⋯`. The Lead gets the comment with its replies, the file and lines, the branch and the pull request, and it keeps working without starting over. A note says the Lead has it, with **Follow**.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-comment-states-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-comment-states-light.webp" width="656" alt="The comment list of the Branch page grouped as Needs you 6, Working, Done and Left open on GitHub, each row with its author, age, file and line, and its state at the right: Question, Push failed, Fix ready or Open">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Run from a comment

A comment that asks for a rework starts a run instead of a quick fix. **Start a run** opens a form in the comment pane with the goal written from the comment and the branch.

You can pick up to three more open comments from the branch to start with. The run reads each comment word for word, and every comment shows the same run. Your own notes and host comments work alike.

### Failed drafts

When a fix fails, the comment says why in one sentence and links to the agent's transcript. You can:

- retry it in the same run
- start over with a new agent
- try another model
- add a hint

When the fix agent finds a comment bigger than one change, it stops early and the comment reads **Needs a run** with what the agent found. Its one button is **Start a run**, and the run's goal ends with that finding.

**Retry the fix**, **Retry with a hint** and **Start over** stay in the `⋯`, and a retry tells the agent you want one change anyway. Such a comment is left out of **Fix N comments** and **Retry N**.

### See what a resolve did

Open a fix run from Activity or from a comment to see what the agent did.

#### The run drawer

A drawer beside the list has two tabs:

- **Fix** shows the status, the comments the run covers, what it did and its commits.
- **Transcript** shows the whole conversation, and you can write to the agent from there.

The drawer opens on Transcript while the run works, and on Fix once the run ended or when it asks a question. A dot on the other tab tells you when something new happens there.

#### Progress on a comment

A comment a fix run covers shows the work on its own row. While the fix works on it, a line under the comment reads **Fixing**, the step and the time. A comment that waits its turn reads **Queued** and its place, **2nd in this fix**.

Point at the row for **Stop** and **Open transcript**. One agent fixes a batch, so Stop ends all of it. Its tooltip names the batch, **Stop fixing 3 comments**, and Stop acts at once. The toast offers **Continue**, and the comments stay open.

A batch shows one count above the list, **Fixing · 2 of 3**, with **Stop all** and **Open transcript** in its menu. When you're on another tab, a dot on Review says a fix is working.

Point at an open comment for **Fix** to fix that comment alone. The result lands on the same row.

#### Review a ready fix

A ready fix reads **Fix ready · Fixed in 90b1d57** with **Review**. It opens the result under the row: what the agent answered, the change, then **Apply**, **Reply** and **Discard**. A change of up to 40 lines shows whole. A larger one lists its files with their counts, and a click opens one.

- **Apply** accepts that fix only, and the row reads **Applied, not pushed**. The undo bar under the list takes back the fix of a pull request comment, as after a bulk apply. A note's fix has **Undo** on its line in **Changes**.
- **Reply** sends your words back to the same agent.
- **Discard** throws the fix away. Nothing is applied and no reply is posted, and the comment is open again with **Fix**.

A fix shared with other comments reads **Apply 2 fixes** and names each one under **Also fixes:**. Discarding it opens every one of them again. A fix made in another worktree, already on the branch or shared with a comment you already decided stays, and the error says why. In the Fix comments drawer, **Discard** throws the fix away, and **Skip** parks a comment.

When the run has finished with fixes ready, every comment keeps its result on its row and in its group. The bar above the list counts them, such as **4 fixes ready**. Hover the count to see what Apply does: it accepts the fixes, and the next push sends them. The push replies to the threads and resolves them where the host can. With two or more fixes ready, the header offers **Apply N fixes**.

#### A fix that failed or stopped

A comment the run couldn't fix reads **Failed** and says why in one sentence. A stopped one reads **Stopped**. Both offer **Retry** in the same run and **Reply** to say what to change, plus a menu with **Start over** with a new agent and **Open transcript**. After a run, **Retry 2 failed** puts every failed comment back in the same run.

A comment that changed after its fix keeps **Fixed in 90b1d57 · Review the fix** and its choice in the drawer.

#### Skipped checks

When the agent says its checks didn't run, Goodboy shows **Checks were skipped: <reason>**. The note sits in the count's menu while the run works, then under the bar and in the Fix tab of the run drawer. An example is dependencies missing from its copy.

When the reason names dependencies, or the worktree of the branch is missing them, the warning offers **Reinstall dependencies**. It installs them in that worktree so the next fix run can check.

### Hints when a fix starts

Tell the agent what to weigh before a fix starts. Every start that launches a fix has one quiet line, **Add a hint**, above its buttons:

- **Fix comments**
- **Apply fix** on a check
- **Analyze again** on a failing check
- **Fix with an agent** after a failed push
- **Rewrite with an agent** on a conflict

The line is closed by default and never required. A click opens a field, **Hint for the agent** (**Hint for the Implementer** for a fix). It grows to six lines, shows a small counter near 2000 characters and clears with an x. **Esc** closes the open popover first, then the field with its text kept, then the page. The first **Analyze** of a failing check stays one click with no field.

The hint goes to the agent as you typed it, ranked below the role and the tool limits, and the agent says in a sentence how it applied it. Goodboy never posts it to GitHub, GitLab or Bitbucket. The first message of the run shows it once as **Your hint**.

A failed start keeps the hint, and so does text typed while the start is pending. A **Retry** on a failed comment reuses the hint of the request that failed.

### Fixes already on the branch

Goodboy checks origin before it pushes. A comment already fixed by a commit you pushed, or by a teammate's commit, offers **Reply and resolve** instead of a new fix.

### A fix that went missing

If a fix commit is no longer on the branch, for example after a squash done elsewhere, the comment reads **Fix went missing**. Goodboy asks git first, then can ask a read-only agent whether the fix is still needed. Nothing is closed or fixed without you.

### Push fixes and replies

Finish a review with **Push N commits** in the Branch header. It covers the comments of the branch on screen, and when the session has more than one repository, the confirm names the repository (`Push 2 commits to hl/fix-duplicate-credit in payments-api?`). It always covers every ready comment.

- When nothing needs a decision, it pushes on that click and says what went out in one line.
- Otherwise a preview counts the fixes, replies and threads to resolve, and its one **Push** button sends them to GitHub or GitLab.
- **Push only this one** in a comment's actions sends just that fix.
- A reply with no code change goes out right away when no fix is waiting.

#### When a check stops the push

When a check of the repository stops the push, the failure card names the check and shows its first findings. **Fix with an agent** starts an agent on the same branch that fixes what the check reports without skipping it. The card follows that agent, even when you leave the page and come back or reload the window.

While the agent works, the card reads **Fixing** with its step and time. It offers **Stop** and **Open transcript**, never **Retry**. Afterwards it reads **Pushed** with what came next, **Stopped** with what stays on the branch, or **Failed** with the reason. **Retry** starts a new agent.

When the agent finishes, Goodboy pushes and sends the replies, or opens the pull request with the text you wrote.

If the worktree has no dependencies installed or reads them from another folder, the page tells you before you push. The failure card then offers **Reinstall dependencies**, which installs them in that worktree with the install command of its lockfile, shows the progress and retries the push.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-push-confirm-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-push-confirm-light.webp" alt="The Review tab of the Branch page with the Push confirm open above its header: Push 2 commits to hl/fix-duplicate-credit?, 1 fix in 1 new commit, 1 reply, 1 thread resolved on GitHub, the two commits, 1 comment needs you first, with Cancel and Push buttons, next to the comment the fix answers">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Replies in your voice

Choose the tone of the replies the agent drafts: **Terse**, **Friendly**, **Formal** or **Like your replies**, which learns from your last 20 review replies on GitHub. **Learn from your replies** shows when at least one project of the workspace is on GitHub. Otherwise you write the style note yourself, and you can always edit it.

### Fixes on a branch that moved

Accept a fix even after the branch got new commits. The fix lands on top of the latest commit, and on a conflict the branch goes back to its old head.

### Squash and fold the resolve commits

Tidy the fix commits before reviewers see them, in the **Commits** section. You can fold a fix into the commit it belongs to, squash it, reword it or drop it, and Goodboy keeps a backup. **Undo rewrite** restores the branch and puts every comment back on its commit.

### Notes before a pull request

Review your own diff before anyone else does. Leave notes on lines or whole files in the **Changes** section. Each file header has **Viewed** and one menu to open the file in your editor at the line you see, show the whole file, comment on the file or copy its path. Hover the path for a card with the file name, its status, its folder and, for a rename, where it came from.

Then hand the open notes to an agent with **Fix comments**, or move one into your GitHub review with **Post to GitHub**. Notes stay on their branch, and notes with no branch wait on the Session overview.

Every comment box here, in Write review and in the resolve flow is the same field. **⌘Enter** saves, and **Esc** cancels only that box. The replies under a comment fold to a count when there are more than two.

#### Fixes for a note

A fix for a note starts on your working tree as it is, uncommitted and untracked files included. The agent is told the note is yours and local, and it never fetches or pushes.

- The proposed change holds only what the agent changed, and Apply lands it on top of your work. With nothing open in the folder it becomes a commit. Else it stays uncommitted and reads **Applied, not committed**.
- **Undo** on the line takes the fix out again and opens the comment. Once you changed the same lines, committed them or pushed them, it says so and changes nothing.
- The note then reads **Applied** and keeps the agent's answer and the change. It names no commit, while the fix is in your files and not on the branch.
- When the branch moved while the agent worked, Apply still lands the fix if it fits.
- When it doesn't fit, the note stays open. The row says the fix is ready but couldn't be applied, because the branch moved or because lines of yours changed, with **Apply again**.
- A run that carries a note and pull request comments lands in your working tree as one. Every comment of it reads the same line and posts no reply until you commit.
- Once you commit on that branch, the rows stop saying not committed yet.
- Apply refuses to overwrite a file of yours, an ignored one included.
- Skip leaves your work as it was.
- A proposed change that misses the commented code says so in one line.

Notes take one fix at a time. While a fix waits for review on the branch, a note fix doesn't start, and while a note fix waits there, no other fix starts. The waiting comment says **Goes next, after you decide on the fix before it**, with a link to that fix. It starts by itself after **Apply** and after **Discard**. **Reply** on a note whose fix is ready sends the same agent back with your words. Its fix is let go once the agent has started, and stays if it doesn't.

### Pull request on the Branch page

Click a branch under **Projects** in a session, and the Branch page opens on **Pull request**. A branch with no pull request yet opens on its own branch page. The Session pages stay on the session, so any other branch is one click away.

#### Tabs

The tabs under the title are **Pull request**, **Changes**, **Comments**, **Checks**, **Commits** and **Runs**. Each tab shows its count, with added lines in green and removed lines in red. Color also marks what needs you, such as the comments that need you and the checks that fail.

A branch row on the Overview opens the tab its state names:

- A failing or running check opens **Checks**.
- Requested changes open **Comments**.
- A conflict, a rebase or commits not pushed open **Commits**.
- Anything else opens **Pull request**, and so do Search, Activity and Tasks.

A comment opens on its own branch, whether you come from a notification, Needs you, Next, the session or the Comments tab, on GitHub, GitLab and Bitbucket. A sibling branch of the same project never takes its place.

#### Checks tab

On **Checks**, a failing GitHub Actions row shows the end of its log under its name, and **Open on GitHub** opens the rest. The first failing check opens with its log, and a click on the row hides or shows it. A check from another service opens on its host.

#### Pull request tab

The **Pull request** tab is the pull request. The title shows its state, and the line under it gives the number, the branch, the base, who opened it and when.

The line under the title says whether it can merge: **Can't merge yet: 2 comments and 1 check failed**, **Waiting for checks and dana-r**, **Ready to merge**.

A short list comes first and says what is left, in the order of the blue button. The first row is the next step. Each row has its own button, so you can do it from there:

- **omar-t asked for changes**, with **Fix**
- **2 commits are only on this Mac**, with **Push**
- **main changed the same lines**, with **Resolve**
- **lint failed**, with **Run again** and **Fix**
- **omar-t has to look again**, with **Ask again**

A click on the row itself opens its tab. **Fix** starts an agent at once, and the row shows it with **Stop**. To pick the comments or the model first, open **⋯** and choose **Choose the comments to fix…**.

What passes stands on one line at the end: **6 checks passed · Approved by kenji-w · Fits on main**. When main moved and your work still fits, there is nothing to do.

Under the list, the description is a card with its author and age. A long description folds behind **Show the full description**, and it also folds after five lines behind **Show all**. It sits in a column of comfortable width beside the reviewers and the issues it closes. You can rename the pull request, edit the description and ask for reviewers there.

When a GitLab project wants every comment resolved, the line under the title and the list say so, and **Open on GitLab** takes you there.

**Conversation** is one timeline with what people wrote, in full, on GitHub, GitLab and Bitbucket. Pushes and check results between two comments fold into one line, and each review app keeps one row. A dot marks what is new since your last visit.

Write in the box at the end and press **⌘Enter**. The line under it says where it goes and as who. If the host refuses, your text stays and the button reads **Retry**, and Goodboy never sends it twice. **Reply** answers that person, and **Start a run** hands the comment to an agent, which reads it but takes no orders from it. Text a comment hides shows under it.

Beside it stand two things:

- **Reviewers** shows each state in words: **Asked**, **Asked for changes** or **Approved**. The person you asked first shows their verdict next to the name. On GitHub, **Ask again** sends them a new request to look.
- **Closes** lists the issues that close with the merge.

The tabs hold the rest. **Changes** and **Commits** show their count on the tab.

#### Unread threads

When review threads are open, a row of the list such as **2 comments wait for you · 2 unread** opens Comments. A thread is unread when you never saw it in Review, or when someone else wrote in it after you last saw it. A reply you wrote never makes a thread unread.

When you open Review, a small dot in the left margin marks each unread thread. The dots stay while Review is open, even when you switch between Open and Resolved or a reply arrives, and they are gone on your next visit.

To tell your replies from others, Goodboy needs your login on the host. It reads the login from the host when you connect and when the app starts. Only that login counts, never a display name.

When the host refuses, the integration page starts with "Unread needs your username." and a **Reconnect** button. Review shows one quiet line until the name is known, and the row shows no unread part until then.

#### The header step

The header holds one next step, the same on every tab, and never a disabled button. It takes the first step that applies:

1. Answer a question.
2. Apply the waiting fixes.
3. Fix the comments.
4. Push once.
5. Fix the checks still red.
6. Ask for a review, or merge.

**Fix checks** starts a Debugger at the first press, and hovering over it names the model. Once the Debugger proposes a fix, the step reads **Start fix**, then **Push fix**.

While an agent works, the header has no filled button. A check agent shows on its check row with **Stop**, and a comment fix run shows on a line under the tabs. The line under the title says why a merge can't go ahead yet. **⋯** always holds the same rows in the same order.

The line under the title says where the pull request goes, such as **into main**. On your own open one, on GitHub and GitLab, it is a button: pick another branch and the target changes, with Undo. **Changes** keeps comparing with the base of your branch.

#### Merge and other actions

Merge, mark ready, reopen, convert to draft and close act on the repository of the branch on screen, never on another repository of the session. Reviewers, linked issues and the text Scribe writes go to that repository too. When the host refuses a review request, the reason shows under the list, with **Retry**.

**Merge** offers only the ways the host allows, and on GitHub, GitLab and Bitbucket it's tied to the commit you reviewed. If the branch moved since, nothing merges and the page asks you to refresh and review again. On GitLab the page uses GitLab's words, such as **Merge request** and **MR !42**.

While commits are only on your machine and no comment waits, **Push 3 commits** is the one primary button. The merge waits until they are online.

The page shows the pull request of the branch you opened, even while a rebase runs on it or the session writes to another branch. The form for a new pull request appears only when the host reports none for that branch.

#### After the merge

The page goes to the **Pull request** tab and says **What is left**:

- **Delete folder and branch**, with the size it frees. When a file isn't committed, a commit is nowhere else or an agent works there, it says so and keeps everything. **Undo** brings the branch back in a fresh folder.
- **Move to Done** for the ticket.
- The next pull request of a series.
- **Archive session**, when no other branch is open.

**Merge when checks pass** takes one press, with the way you merged last in that repository. It becomes **Cancel auto-merge**. In a menu it still asks.

#### A branch with no pull request

A branch with no pull request gets its own page. It shows the branch name, whether it's pushed, a declined pre-push hook when there is one, and then the form.

- **Push and create pull request** is the one filled button, also when main moved. A line beside it says when main has newer commits and yours fit on them.
- **Open pull request** is the blue button of the branch on the other tabs. When the Lead or Scribe wrote the text, one press pushes and opens it. With no text it opens the form. A push that fails opens nothing and says why.
- The form is filled from the branch. One commit gives its headline as the title, several give the linked issue and the first headline, and the description lists the commits.
- It always opens the pull request from the branch on screen.
- When somebody pushed a commit you don't have, the form asks before it replaces the branch online.
- **Open as a draft** is a switch, where the host has drafts.
- While a rebase is stopped on conflicts, the form waits and the conflicting files are listed instead.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-pr-page-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-pr-page-light.webp" width="749" alt="The Conversation tab of the Branch page for hl/fix-duplicate-credit, titled Stop retried webhooks posting a second credit, with the tabs Conversation, Changes, Review 9, Checks 1, Commits and Runs, #318 into main by nadia-p and the Fix checks button, the Not ready to merge card listing 1 check failing, Changes requested by omar-t and 3 commits behind main, the reviewers, the checks, the author, the linked issue, the description with its Edit button and the start of the activity">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Work behind a branch

The **Runs** tab is one list of the runs that worked on the branch, with the ones that need you first. A run that waits on a question shows **Answer** with the question under its title, and a run that can go on shows **Continue** or **Start**. Finished runs fold under **N finished**, and archived runs fold under **N archived**, where you can restore them.

- The tab's badge counts the runs that need you, in color, or else the runs still working.
- When you open a run or answer its question, **Back** returns to the tab.
- **Open branch** on a session page lands on this tab.

### One trail to the Branch page

Every way into a branch opens the same Branch page, whether you come from Search or run, a notification, a chat card or the board. The session pages stay on the session, and **Back** walks your history.

### Write it

Get a pull request title, description and changelog entry in your repo's format, and then Goodboy pushes the branch and opens the pull request. Linked issues become closing references.

If a step fails, the reason shows next to **Retry** and the text is kept. A retry never opens a second request, and when the host already has one for the branch, Goodboy links that one.

When only the saving of the link failed, Goodboy still returns the number with a warning, **Opened #14, but Goodboy couldn't save the link**, so **Refresh** picks it up.

### PR description follows the push

After a history push, Goodboy updates a description it wrote, so it keeps matching the branch. It leaves a description you edited yourself alone.

### Read the code

Read the branch against its base in **Changes**, in one column or two. The changed files sit in a list on the left, and **6 left** over it says how many you did not mark **Viewed**. Press **Next** to go on: first to a comment that waits for you, then to a file that changed since you looked, then to the next file.

- Drag the list's edge to widen it or hide it, and **Show files** brings it back.
- The menu over the list says what you compare with. Choose everything against your base, only what is **Not committed**, one commit or another branch of the session. **Copy as patch** is there too.
- The size of the change stands over the code, such as **6 files +53 −24**. Every folder and file in the list has its own.
- **Commit 1 file** in the header opens the open files with a tick each and a message. Only what you tick is committed, and your hooks run. A file goes back to your base with **Restore from main** in its menu. Both have an **Undo**.
- While an agent works in the folder, nothing is committed, restored, applied or undone. The line names the agent and offers **Stop**.
- Press a line number to comment, or drag for a range. **Add comment** keeps it for later. **Fix now** saves it and starts an agent. The agent changes the code, or answers you on that line.
- Your comments and the reviewers' threads sit under their line. While an agent works there, the line says who, what it does and since when, with **Stop**. A fix that has to wait says it goes next.
- A ready fix shows only the lines it changes, with **Apply**, **Reply** and **Discard**. A question asks you there, and a failed fix gives its reason with **Retry**. An applied or closed comment becomes one line. The fix is signed when you sign your commits.
- Over 60 files, the list is sorted by what matters, with the code first. The same edit in many files shows once, and one **Viewed** marks them all. **Show folders** gives the folders back.
- A file you viewed that changed later comes back with only the new lines, under **New since you looked**. **Show the whole change** gives you the rest.
- A file with a comment that waits for you never folds. Comments on lines that are gone fold at the end of their file, and those on files that are gone at the end of the page. Each fold says how many wait for you.
- The diff follows the files on disk. It updates by itself after a fix you apply, an undo, a commit, a rebase, a pull, a branch switch or an agent turn. An edit in your editor or terminal shows within a few seconds. Your place, the open files, your **Viewed** marks and a comment you are writing stay as they are. Nothing changes when the files did not.
- With the keyboard, the arrows move by line in a file, Shift marks lines and **C** comments.
- The Branch header refreshes after a local commit edit, with **Push** as its button.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-diff-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-diff-light.webp" alt="The Changes tab of the Branch page for hl/fix-duplicate-credit with a diff of ledgerClient.ts and postCredit.ts, each file header with Viewed and Comment, Viewed 0 of 6 and Next above the diff, and on the left a filter box and the changed files in a tree with their added and removed lines">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

Switch the list from **Changed** to **All files** to see the whole worktree in the same tree, with the changed files marked. An unchanged file opens in place, with **Back to the changes**, and it's still open on that project after a window reload. The project and branch chip at the start of the toolbar picks another branch.

### Write review

Review someone else's pull request from its diff. The file list, **Viewed** and **Next** work as on **Changes**, with marks of their own. Click a line number and press **Add to review**, then press **Review** to choose **Comment**, **Approve** or **Request changes** and add a summary.

The review goes to the pull request of the branch on screen, or the one you picked when the branch has several. The line under the form names it: **GitHub shows it on payments-api #318 as one review.** A comment stays on the request you wrote it on, even if you switch projects before you submit. **Write review** and **Create pull request** wait until the app has read the request and who you are. Neither shows up and then goes away.

- A branch without a request offers only the requests linked to the session from its own repository.
- When the page holds more than one request, the form asks which one, and the choice stays while the diff loads or fails to load.
- On Bitbucket the page says **Bitbucket reviews are written on Bitbucket.** with **Open on Bitbucket**.
- If a submit fails, your comments and the summary stay.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-write-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-write-light.webp" alt="The Changes diff with the Review panel open: Line comments 1 for src/webhooks/applyWebhook.ts:26, a Verdict of Comment, Approve or Request changes, an optional Summary, GitHub shows it as one review, and a Submit comments button" width="800">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

**Also in this area**

| Feature            | What it does for you                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Written by Goodboy | Comments Goodboy posts end with a line that says so, and a setting turns it off                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Resolve again      | Rereads a comment and tries the fix once more                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Checks             | Lists CI checks in four groups: Failing, Running, Passed and Skipped, each with its count. Rest on a row for its details. **Run again** on a failing GitHub Actions row runs its workflow's failed jobs once more. **Analyze** on a failing row asks the Debugger why it failed. The work shows under the row's name. **Cause found** has **Review fix**, which opens the proposal and **Apply fix** under the row. **Fixed, not pushed** has **Push**, and **Failed** has **Retry**. **Pushed** turns to **Fixed** once the check passes. A row keeps its group while you stay on the tab. The Checks property, readiness, the activity row and the worktree entry read one word: `2 failing`, `1 running` or `5 passed`. |

## Under the hood

This part is for contributors and agents who change the feature.

- Threads in Changes: `useDiffReviewThreads` reads the host threads of the branch on screen. It asks for them with `refreshSessionPrDetail` when the detail is not loaded. Each state word comes from `hostThreadStatusOf`, which asks `reviewCommentStateOf`. `placeThreads` splits the threads into line, file and outdated ones (`threadPlacement.test.ts`, scene `diff-threads`). A thread draws `CommentFixVerb`, the `reviewComment.draft` verb of `ObjectActionVerb`. A thread with a result draws `ThreadCommentResult`, one at work `ThreadWorkLine`, and a closed one `ThreadFold` (`threads.test.tsx`). `GoneFileThreads` lists the comments of files that left the whole diff, and `waitingThreadsOf` gives **Next** the ones that wait (`ChangesPage/results.test.tsx`, `nextStopOf.test.ts`).
- Diff reload: `invokeCommand` raises `raiseWorktreeFilesChanged` after each command listed in `worktreeWritePathsOf`. `finalizeTurnStream` raises it when a turn ends. `subscribeWorktreeFiles` adds a visible-only tick every 5 seconds. `useSessionDiff` reads the patch again quietly and applies it only when the text differs. `useDiffBodies` reads a body again when `changedPathsOf` says its file changed. A poll waits 20 times the last read, at least 5 seconds. A new command that writes a worktree joins `worktreeWritePathsOf`. `watchPath` lets a drawer that reads through a loader follow a worktree.
- Lines: `LineGrid` makes the code of a file one Tab stop, and `gutterStepOf` finds the line above or below.
- Comment door: `threadMountIdOf` is the one owner of the mount a thread sits on. A note matches the mount of its project and branch. A host thread matches the mount that carries its request in `reviewSourceEntriesOf`. A project with a single mount is the last resort. `commentBranchPlaceOf` turns that into the place of every door (`openReviewComment`, `attentionPlace`, `requestReview`, `openReviewTarget`). With no owner it keeps the branch on screen (`commentOpensItsBranch.test.ts`).
- Review list: `ReviewList`, `ReviewListRow` and `commentsCountOf` draw the list and the count on **Fix N threads**.
- Unread threads: `unreadThreadsOf` is the one function. It joins the threads to the comments of the selected source, keeps the threads `rowBelongsToSource` lists, and returns null while the reads or the viewer identity are not loaded. `useUnreadThreads` feeds it to `usePullRequestReadiness` (the line) and to `useThreadVisit` (the dots). `ReviewFlowVisit` mounts `useThreadVisit` above `ReviewFlow` and gives the visit snapshot to `ReviewList` through `ThreadVisitContext`, so it survives the Resolved switch and an empty list. A write is deduped only while it is in flight.
- Read record: the `thread_reads` table (m239), keyed by session and host thread id, behind the `store/slices/thread-reads` slice. m239 backfills one row per existing `resolve_threads` row at the migration time. `read_at` is the latest time of a comment by someone else among the shown ones, falling back to the fetch time, and the upsert keeps the `MAX`. Memory changes only after the write succeeds and only inside an entry that a load created. A load merges with `max` per thread, so a late load never undoes a mark, and a late `loadThreadReads` answer is dropped.
- Viewer identity: `viewerIdentityOf` reads the connection that serves the selected source. That is the GitHub status of the session workspace, with the default status only when the workspace has no scoped token. It is the GitLab `username` of the binding for that workspace, project and host. It is the Bitbucket `nickname` of the binding for that workspace and project. Only that canonical id counts, never a display name. It returns null when that connection has none, even if another connection has one, and the unread logic waits.
- Identity health: `viewerBindingOf` picks the binding. `identityHealthOf` turns a missing name into the one line and the Reconnect action. `IdentityQuietLine` shows the quiet line in Review. `refreshViewerIdentity` re-reads the name from the host, with no token sent, whenever `loadIntegrations` runs or a key check works. `useThreadVisit` takes `isVisible`, the Branch page `isActive`, false while the agent overlay covers it. It takes no snapshot and sends no write while that is false.
- Comment drawer: `ReviewCommentDrawer` and `CommentDrawerActions`.
- Create and Write review wait for the read. `pullRequestReadOf` folds the host read of the branch (GitHub, GitLab or Bitbucket) with the viewer. While it runs, `pullRequest.create` and `pullRequest.writeReview` are `readNeeds: ['record']`. The slot is an empty box. A failed read draws neither. Test: `pullRequest.read.test.ts`, one block per host.
- Write review target: `mountReviewOf` gives the request of the branch on screen, its `mountSelectedPr` pick before its canonical one, never a request of another branch. A branch without one gets the linked requests of its repository. With no branch on screen it gives every choice, and on Bitbucket the link. `ReviewTargetChooser` draws the choice in the form and above the diff while it loads or fails (`WriteReview/index.test.tsx`). `addReviewDraft` takes the target and stamps it on the draft, and `publishPrReview` sends only the drafts stamped with the target it is given (`index.test.ts`, `mountReviewOf.test.ts`).
- Reply style: `useGithubProjectRoots` reads each project remote and returns null until the answer matches the workspace and projects on screen. `learnWorkspaceReplyStyle` reads only those on GitHub and turns every failed read into a line that says your note is unchanged (`learnWorkspaceReplyStyle.test.ts`, `WorkspaceReviewRepliesSection.test.tsx`).
- Note fixes: `owner_tree_on` and `integrate_onto_owner_tree` in `apps/desktop/src-tauri/src/worktree/candidates/owner_tree.rs` start the copy on the working tree and land the fix, as commits when nothing is open in the folder and uncommitted otherwise. `undo_landing` takes it back (`undoAppliedFix.sqlite.test.ts`). `readyFixBlocking` in `resolveLane.ts` holds a fix behind a ready one, `queueTurnInLane` queues a reply behind it, and `FixBeforeLine` draws the line (`queueTurnInLane.test.ts`, `discardFix/discardProposedFix.sqlite.test.ts`). `move_branch` in `branch_move.rs` moves a comment fix onto the branch by name. `buildResolverKickoffParts` adds the note section to the brief, and `isOffTargetFix` decides the line under Proposed change. A run that ends without a result records `no_result`.
- Broad comments: `commentScopeOf` is the one breadth rule, long meaning past 400 characters. `commentLaneOf` turns it into the fix, run or in-run lane, and `useReviewEntries` puts the lane on each entry. `useBranchReview` counts **Fix N comments** and the run suggestion from that lane. `reviewBarPlanOf` leads a broad comment with `reviewComment.startRun`, and `branchStepOf` adds the `suggestRun` step. A run still working puts its threads in the in-run lane (`isRunningCommentRun`). A run is a Lead started from comments or any open Lead a comment was sent to (`holdsCommentThreads`); a fix or a recheck never is.
- Selection: `useCommentRunThreadIds` frees the comments of a completed, skipped or finished run. `rowQualifierOf` says why a comment in a running one cannot be selected. `FixCommentsDrawer` reads the branch scope of `useReviewEntries`, the one the head counts, and starts its batch with the comment's own mount (`launchThreadsOf`, `startBatch`).
- In a run: `commentRunViewsOf` maps each thread to the run `commentRunOf` names, with the word `sessionRunsOf` gives that run (`useCommentRuns`). `projectResolveComment` turns an open, failed or left open thread into `in_run` while the run works, and an open or failed one into `run_finished` after; `CommentRunStrip` draws the drawer strip. The actions read `runAgentId` to leave out Fix, Skip and the fix retries (`reviewComment.matrix.test.ts`, scene `u47-comment-run-working`).
- Run end: `commentRunViewsOf` gives each run view an `end` (working, finished, stopped) and the Lead's `outputSummary`. A stopped or failed run still names its threads, and `projectResolveComment` gives them their own word back. `useCommentRuns` and the action facts share `commentRunViewsFrom`.
- Run end actions: `reviewComment.resolveRunNote` closes a note with `closeResolvedNote`, and `reviewComment.reopenRunNote` reopens it. `reviewComment.replyFromRun` calls `replyFromCommentRun`. It reads the mount's worktree status, refuses while commits wait to be pushed, then calls `replyAndResolveThread` (`replyFromCommentRun.test.ts`). `reviewComment.keepOpen` leaves the comment open. `sendChangeToCommentRun` queues the new text and only then settles the change (`sendChangeToCommentRun.sqlite.test.ts`, scenes `u47-comment-run-finished`, `-stopped`, `-changed`).
- Send to Lead: `reviewComment.addToRun` offers the newest open Lead on the comment's mount (`joinableCommentRunsOf`, `commentMountIdOf`). `addToCommentRun` appends the thread with `addAgentSourceThread`, a single SQL statement that skips a known id and refuses a stopped or done run. It then queues the quote for the Lead and drains the queue, so an idle Lead reads it now. The queued message carries the thread, and removing it before the Lead reads it frees the comment (`releaseSourceThread`). A queue that cannot be saved removes the thread again (`addToCommentRun.sqlite.test.ts`).
- Needs a run: the fixer ends a thread with `<<comment-needs-run threadId="..." reason="...">>`, parsed in `packages/core/src/context/marker-parsing.ts`. `resolveTurnPatchOf` fails only that thread with a `needs_run:` reason, `persistResolveTurn` records the cause `needs_a_run`, and `reconcileResolveAttempts` never files it as `app_closed`. `failureSentence` reads the thread reason first, `isFixableThread` keeps it out of the bulk counts, `NeedsRunNote` draws the line and `runGoalOf` ends the goal with the finding.
- Conversation marks: `activityRowOf` gives a person's item a face and every other item a `WorkNode` state. `ActivityLeadMark` draws it with `look="quiet"`. `EventsRow` puts the age in the `ActivityMeta` time column, on a 1px `border-soft` spine.
- The list: `mergeBoxOf` builds the rows from `RequestVerdictFacts` and orders them by `branchStepsOf`, the list whose first entry is the header step.
- Next step: `branchStepOf` picks the Branch header step on every tab, from the comment facts of `useBranchReview` and the check chain of `useBranchCheckStep`. `checkChainActionOf` runs Fix checks, Apply fix and Push fix for the header and the Overview row alike. `AnalyzedCheckWork` draws a check agent on its row with `ItemWorkLine`, `checkTabLiveOf` names the dot on Checks. `commentWorkOf` gives a comment Fixing or Queued with its place, and `CommentWorkLine` draws it on the row. `FixRunCount` counts a batch in the comments bar and `commentTabLiveOf` names the dot on Review. `useHeldReviewGroups` keeps each comment in its group while the tab stays open.
- Landing: every row of a run that landed in the working tree carries `isInWorkingTree` and no sha, a pull request comment of a mixed run included. `markWorkingTreeLanding` keeps the head the fix landed on, and `isWorkingTreeLanding` drops the mark once the worktree head moved past it (`noteAndCommentLane.test.ts`). The sha link of a landed fix opens the Commits tab. `isNotApplied` on a candidate swaps the row to **Apply again**, and `notAppliedWhy` picks the sentence for a moved branch or for lines of yours that changed.
- Fix run state: `rowFixOf` gives a row its Fixed in sha or failed fact. `commentRowResultOf` turns it into the row's word, sentence and action (`CommentRowWork`, which opens the one `CommentResult` block). `useCommentRow` runs Fix, Retry, Apply and Discard per row through `usePendingAction`. `discardProposedFix` drops the candidate and puts every thread it answers back to `new` in one transaction (`discardResolveFix`; `discardFix/discardProposedFix.sqlite.test.ts`, `resolve-discard.test.ts`, `rowResult.test.tsx`). `fixRunReadyOf` picks the fixes `FixRunReadyCount` counts in the bar. `dropLaunchedSelection` runs in `startBatch`. `checksSkippedOf` reads the skipped checks and `isMissingDepsReason` tells when the reason is about dependencies.
- Reply on a ready fix: `replyToReadyFix` discards the fix and starts the agent on every comment the fix answers. `restoreResolveFix` puts the fix back when the start fails, only while each comment still holds the revision that discard left. A comment that moved on meanwhile is left alone, and the error says the reply did not start (`discardFix/replyToReadyFix.sqlite.test.ts`, `resolve-restore-fix.test.ts`).
- Add a hint: `apps/desktop/src/features/resolve/components/FixCommentsDrawer/index.tsx` (Fix comments), `apps/desktop/src/features/branch/components/CheckAnalysisDrawer/ProposedFix.tsx` (**Apply fix**, in the drawer and under the row) and `apps/desktop/src/features/branch/components/CheckAnalysisHint.tsx` (**Analyze again**).
- Fix menus: `FixRunCount` and the failed menu of `CommentResultActions` take their verbs from the `fixRun` kind of the action registry.
- Fact cards: `fileCardOf` builds the card on a file path and `checkCardOf` the card on a check row.
- Checks: `PrChecks` and `CheckRunRow` draw the grid, and `features/branch/components/AnalyzedCheckRow/` reads the state of an analyzed row. `checkItemWorkStateOf` turns the chain into a word of `ITEM_WORK_WORDS`. `checkRowResultOf` gives each result word its sentence and its one action (`CheckResultAction`). `CheckProposalInline` opens the proposal under the row, and `useAnalyzedCheck` finds the fix of a re-run check by name. `useHeldCheckGroups` keeps each row in the group it had when the tab opened, scoped to the session, mount and review; another scope starts fresh. `pushCheckFix.ts` pushes the fix, `ciFixOutcomeOf.ts` writes the outcome line and `ciFixStepsOf.ts` the steps. `checksWordOf` words the checks over `pullRequestRunsOf`.
- Check log: before any analysis `AnalyzedCheckRow` reads the failed log through `useCheckLog` and the `readCheckLog` store action (`fetchFailedCheckLog`, only for a job `actionsJobOf` knows) and `CheckLogInline` draws it (`AnalyzedCheckRow/index.test.tsx`).
- Tab of a fact: `tabForFactOf` picks the branch tab from a branch state or a move kind, addressed by mount id (`tabForFactOf.test.ts`).
