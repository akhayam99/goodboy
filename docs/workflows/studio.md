# The Workflows studio

> **Read this when** you change the Workflows tab of the Workspace page: how
> workflows and saved steps are listed, imported, restored, drafted or edited, or
> how a run gets its title. **Not for** the defaults of every run, see
> [rules.md](rules.md), or the tables behind it, see [code-map.md](code-map.md).

The Workflows studio keeps the workflows of a workspace. It is the **Workflows**
tab of the Workspace page (`WorkflowsTab`). The list sits above a **Saved steps**
band, and **Open saved steps** opens them as a page of the tab.

## The list

- **New workflow** opens a draft. The page `⋯` holds **Import workflows…** and
  **Restore built-in workflows…** (the `workflowList` kind of the action
  registry).
- Each row opens its workflow; its last cell ("3 runs") opens the runs pane.
  Built-in rows say **Built in**, and **Edited** once you change them.
- **Import** lists the custom presets of every other workspace and copies the
  checked ones at once. A copy whose name is taken gets its workspace name
  added, for example `Settlement replay (Northwind)`.

Goodboy comes with three built-ins: **Refactor** (scout, plan, implement,
test), **Plan and ship** (scout, plan, implement, review) and **Fix a bug**
(investigate, implement, test).

**Restore built-in workflows** asks first and names only the built-ins you
edited or deleted in this workspace. It puts back their name and steps, drops
the steps you added, and leaves your own workflows alone. A built-in whose name
one of your workflows now holds is left out, and one you never had is not
counted as deleted. With nothing changed the button is not shown. A new
built-in from an update reaches every workspace at
the next launch, unless the name is taken. The ids and the seeder are in
[code-map.md](code-map.md#built-in-rows).

## The workflow page

A row opens the workflow page: the guide fields, the step tree, **Keep steps in
order** and **Models**. A saved workflow autosaves.

- **Draft steps** asks an agent to write the steps from **Use it when** and
  **First, check**. With steps already there it reads **Redraft steps**,
  starts at once, and offers an undo once the new steps land.
- **New workflow** and **Duplicate workflow** open the page for a workflow
  that does not exist yet. It starts from the workspace rules, asks for a name first
  and writes once, on **Create workflow**; nothing autosaves before that. A
  draft stays while you switch sessions and goes once you create or discard
  it. **Duplicate workflow** fills the page from the source under the name
  "<name> copy". **Discard** goes back at
  once and the toast's **Undo** reopens the draft.
- Renaming a preset gives you a new workflow of your own; the shared preset
  keeps its name.
- **Delete** on a workflow and **Remove** on a saved step act at once with
  **Undo** in the toast.

### Editing a step

Click a step to edit it in place: title, role, instruction and expected output,
and the weight.

- Instruction and expected output are markdown fields with **Polish** and
  **Undo polish**.
- The weight is **Follows role** (the default, the weight of the role) or
  **Heavy**, **Standard** or **Light**, with **Effort** and **Reply length**
  under it. The step stores it as its size and Goodboy picks the model when the
  step runs. A saved step shows its weight and has no weight choice of its own.
- The footer has one primary, **Done**, and a `⋯` with **Duplicate**, **Save
  as step**, **Move up**, **Move down** and **Delete step** (at once, with
  **Undo**). The grip drags a step and its arrow keys move it.

### Saved steps

**Add step** offers a search, **Blank step**, the built-in steps and the
workspace's saved steps; the pick lands at the end of the tree with its editor
open. **Save as step** saves a step to the workspace, and the **Saved steps**
tab manages them.

- Built-in steps, one per role that works in the repo, cannot be edited or
  removed. **Save a copy** makes a workspace copy that says what it is based
  on.
- A saved step saves once, on **Done** or when you move to another row, never
  on every field.

## Run titles

Each run gets its own title, at most six words, written from the run goal by
the `agent_naming` task model when the run starts. The prompt asks for a verb
plus an object in the language of the goal, inside one tag:
`<title>Block double credits</title>`. Only the tag is read (`titleInTag` in
`@goodboy/db`, plain `indexOf`, no regex).

- A missing, empty or unclosed tag, a title over six words, a sentence that
  reads as the model talking, or a text about the title, role, task or routing
  is discarded. Only the leading phrase of a talk reply is matched, so "Fix
  title generation crash" stays.
- A title the detector reads in another language than the request is discarded too.
  With a **Language** set, the title prompt asks for that language and the check
  compares the title with it, never with the request.
- A discarded title falls back to `heuristicAgentTitle` in `@goodboy/db`: the
  first clause of the goal, at most ten words and 60 characters, cut on a word.
- One parser serves run, agent and session titles (`parseGeneratedTitle`, then
  `cleanWorkflowRunTitle`). A stored title goes through the same check when the
  rows load; one that fails shows the goal title and the row is not written.
- A generated write never replaces a name you chose:
  `updateGeneratedWorkflowRunTitle` and `renameSession` with `titleUserEdited`
  false both carry `title_user_edited = 0` in the `WHERE` clause.

Until the title arrives, or when the run has no goal, screens show the workflow
name. An orchestrated run keeps the name generated for its workflow
(`generateWorkflowTitle` renames one that started on the fallback name) and
gets no second title. You
rename a run from its row on Runs. That name stays with the run, and
the preset keeps its own name.

## When a run starts

A preset run starts as soon as it is attached, unless it was attached queued;
then it waits for **Start run**. A run saved to start **After** another run
starts by itself once that run completes, and **Start run** starts it by hand.
Nothing in the desktop creates a new chained run.

The level of initiative comes from the workspace rules, `DEFAULT_AUTO_LEVEL` until
you change it. `levelGateOf` decides what each level asks:

- **1** asks before every agent, **2** only before an agent that writes.
- **3** starts writers by itself once you approved the plan.
- **4** and **5** ask for no plan approval.

No level merges, releases or deploys. Search finds older names such as
**Stops** through `FORMER_NAMES`. The choice is stored as the run's autorun flag
plus the run's copy of the rules, and changes later from the run's level chip.
