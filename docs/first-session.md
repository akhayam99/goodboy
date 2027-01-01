# Your first task

Go from install to a merged pull request in one session. The steps use Harborline, a team with three repositories: payments-api, ledger-core and notify-relay.

### 1. Install and open a folder

[Install Goodboy](../README.md#install) and open it. One page finds the agents on your computer, and one signed-in agent is enough. It lists the repositories in your folders for code: press **Use Harborline**. If yours isn't there, drop its folder on the page or press **Choose a folder** (⌘O).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-workspace-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/setup-workspace-light.webp" alt="The first launch asks where to work: Harborline is marked, with Acme web and Cascadia below, and the button Use Harborline">
</picture>

<sub>Screenshot from Goodboy 0.67.5</sub>

### 2. Write the ask

Press ⌘N. On the New session page, write the goal in your own words, such as "Stop retried webhooks posting a second credit". Press **Start**. A Lead runs it and starts an agent for each job, such as reading the code, writing the fix and testing it. A small change can go to one agent, with no plan. The level you pick decides when it stops to ask you.

### 3. Watch it on the board

The Board shows every session in four lanes: **Open**, **Running**, **In review** and **Done**, which also holds the **Archive** row. Your session sits in the lane that matches what is happening in it. When an agent needs an answer or an OK, the card turns yellow, moves to the top of **Running** and says why. Press ⌥⌘↓ to jump to the next session that needs you.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/board-stage-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/board-stage-light.webp" alt="The Harborline board in four lanes: Open, Running with two sessions waiting on a question, In review and Done with the Archive row">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### 4. Review in place

When the work is ready, Next in the session offers **Open a pull request for hl/fix-duplicate-credit**. Open the branch under **Branches** to reach the Branch page. Read the diff in **Changes**. Once the pull request has comments, tick the ones you want fixed in **Comments**, press **Fix** with their number, then **Start fix**. An agent works in its own copy of the branch, and you accept, edit or skip each result.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-resolve-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-resolve-light.webp" alt="The Comments tab of pull request #318, 8 open and 1 resolved, grouped as Needs you, Working and Done, each with its state">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### 5. Merge from the session

Press **Push** in the Branch header. A short confirm counts the fixes, replies and threads it will send, and one **Push** sends them. The merge box on **Pull request** says what still holds the merge, such as **Blocked by a failing check**. When nothing blocks it, press **Merge** in the same header. Next then offers to remove the payments-api worktree.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-push-confirm-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/review-push-confirm-light.webp" alt="The question before a push: 2 commits, 1 fix, 1 reply and 1 resolved thread, Cancel and Push, next to the comment the fix answers">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Next

- [Set up](features/setup.md) covers agents, workspaces and your tools.
- [Start a task](features/start.md) explains how Goodboy picks what runs.
- [The board](features/board.md) covers lanes, cards and bulk select.
- [Review and resolve](features/review.md) walks through the Branch page in full.
- [Workflows](features/workflows.md) explains steps with their own role, model and effort.
- [Fix a failing check from the board](walkthroughs/fix-a-failing-check.md)
- [Comment on a plan, then run it](walkthroughs/comment-on-a-plan.md)
- [Review a pull request with comments in place](walkthroughs/review-with-comments.md)
