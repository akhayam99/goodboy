# Plans, reports and wireframes

Plans, reports and wireframes live with the task. You can read, comment on, version and run them, and every one stays available as a file on disk.

### Artifacts

Keep everything a session made in one list. Use the tabs **All**, **Plans**, **Reports** and **Wireframes** to filter it. The tabs and the files button share one row on the left edge of the list. A tab with nothing in it shows no count and stays open.

#### Groups

Rows sit under plain labels, and the groups that need you come first:

- **Needs you** holds a plan only while its own planner waits for your answer.
- **Running** comes next.
- **Ready** holds plans.
- **To read** holds reports and wireframes.
- **Used** holds a plan that ran, or a version a newer one replaced.
- **Recently deleted** sits behind **Show**.

#### Rows

A row has the same shape as a Runs or Questions row: a state dot, the kind, the title, the state word, the age and the action. A plan with parts opens them from the arrow before its title. Hovering the state word opens a fact card.

Each row has one action, such as **Run plan**, **Approve** or **Answer**. **Delete** moves an artifact to **Recently deleted**, where **Restore** brings it back.

A row action that fails leaves the row as it was and writes one line to the log with **Retry**. An empty page says **No artifacts yet** and carries **New artifact**. A read that fails says **Couldn't load artifacts** with **Retry**.

#### By branch

With two or more branches among the artifacts, a switch groups the list **By branch** or **By state**, the same choice as on Runs. Goodboy takes the branch from the mounts the artifact was made for, and falls back to its agent, then to its run.

Each branch or series is its own group, and the groups that need you come first. **No branch** holds what isn't tied to one. An artifact on two branches shows in both, marked **Also on**.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/artifact-list-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/artifact-list-light.webp" alt="The Artifacts tab of a Harborline session grouped By branch, with the All, Plans, Reports and Wireframes filters and the By branch and By state switch: payments-api fix/duplicate-credit, notify-relay feat/retry-budget and ledger-core rec/2-backfill, their rows marked Ready or Ready to run, a report marked Also on another branch, then No branch and Recently deleted with Show">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Plan parts and Run plan

Check a plan before it runs. A plan can give each part done-when checks and the files it expects to touch, and **Run plan** turns each part into a subagent.

Parts that touch the same file never run at the same time. The plan page groups the parts into **Runs first** and **Then, in parallel**, names a shared file and shows each part as a block of its files.

On a plan that came from a workflow, the action reads **Approve** and continues that workflow.

One line under **Parts** says how they run. It reads `3 parts, one after the other.` or `3 parts, 2 at once.` A part with no chosen model reads **Default model**. A plan version reads `v3`.

### Plan beside the planner

Read the plan without leaving the planner. It shows as one row in the planner's chat, and pressing the row opens the plan in a drawer on the right, with **Open full page** and **Edit**. Reports and wireframes open the same way from Activity or from their chip in a transcript.

### Comment on a plan

Point at a part, a paragraph or a few words and leave a comment. Comments stay drafts until **Send to planner** posts them in plan order and asks for an updated plan. When the new version lands, each comment reads **Addressed** or **Not changed in v2**.

While comments wait, **Send to planner** is the one filled button. **Run plan** and **Approve** ask before they go on without them.

#### Drafts

Goodboy keeps text you typed and didn't add as a draft. It saves the draft when you leave the box, press Esc, press a button, close the page or reload. Drafts load when the session opens, so a restart keeps them.

The send and run buttons wait for that save. If it made a new comment, they ask again instead of starting. A comment that failed to save keeps its text and place and comes back as an open box, and those buttons stay off until you save it or press Cancel.

#### After the plan ran

The bar reads **Not sent**, with **Send to** the agent and **Copy**. A stopped agent, or a plan with no known agent, leaves only **Copy**.

An agent that is still writing takes the comments in its queue, as a chat message does. Comments sent this way are never read back as a plan revision.

### Report as a document

Read a report as one document. The page head names it once, with who wrote it and when. The document starts with one line: its kind, date, version and who wrote it. A long report has an **Outline** on the left, or a **Contents** button when the panel is narrow. **Edit** changes the text in place.

In a table, a path shows its last folders and its file name. Hover it to read the whole path, and a copy takes the whole path too. A table too wide for its place scrolls while its first column stays, and in a narrow panel each row becomes a small block. A long list of files folds under **Show 5 more**.

**Write again** sits in the page head, beside the other actions, and opens a hint field with the chips **Shorter**, **More numbers** and **For a non developer**. The same agent writes the report again in place, from the stored report and your hint, so it works after the session was closed. While it writes, the report stays readable and **Stop** keeps it. **Undo** brings back the version before, until the next one or until you leave the page.

If it fails, the error and **Retry report** show and the report you had is untouched. In a second window the first regenerate wins and the late one is dropped. The same chips sit under the brief when you create a report.

While an agent still writes an artifact, its page says so in one sentence. **Follow** opens that agent, and each scout under **Agents on this run** opens its own.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/artifact-report-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/artifact-report-light.webp" alt="The report Retried webhooks no longer double credit, with an Outline (What was wrong, Where it came from, What changed, Evidence, Sources, Open questions, Next steps), the section What was wrong and the What changed table">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Files on disk

Open any artifact as a folder, in your browser or your file manager. Goodboy rewrites the folder on each revision, and it follows renames.

- A plan or a report opens in a tab beside the session when Links says In Goodboy, and in your browser on a ⌘-click.
- A wireframe always opens in your browser.

### Create a wireframe

Describe the screen, add attachments, and choose how faithful it is and which device it targets. **Draw a wireframe** is the last entry of the **New** menu in a session, after **Start a run** and **Write a report**.

The form has these fields:

- **Brief** is where you describe the screen.
- **Attachments** are files that go with the brief.
- **Fidelity** is **Plain wireframe** or **Repository styled wireframe**.
- **Target** is **Phone**, **Desktop** or **Phone and desktop**.
- **Included context** lists exactly what goes into the pack.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/artifact-create-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/artifact-create-light.webp" alt="The Draw a wireframe form with a Brief, Fidelity set to Repository styled wireframe, Target set to Phone and desktop, a Context line of 10 sections and the Model chooser beside Discard and Generate wireframe, ready to press">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Wireframes scouted first

Get wireframes that start from your code. Before drawing, two scouts read the repo, one for **screens and routes** and one for **data and contracts**. Each claim they make has to cite a file that exists, and the run shows how many were verified.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/artifact-scouts-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/artifact-scouts-light.webp" alt="The Artifacts tab of a session while a wireframe is still being written, with Agents on this run: screens and routes done in 14s with 8 of 11 claims verified, and data and contracts still running">
</picture>

<sub>Screenshot from Goodboy 0.67.1</sub>

### Wireframe versions

Go back to any wireframe version with **View**, **Compare** and **Restore**.

### Compare

See what changed between two wireframe versions side by side. Pick the versions at the top and a screen on the left, and the change list sits underneath.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/artifact-compare-dark.webp">
  <img src="https://raw.githubusercontent.com/akhayam99/goodboy-media/main/features/artifact-compare-light.webp" alt="Compare v2 to v3 of the Deliveries wireframe: the screens Deliveries (Changed), Delivery detail (Same) and Endpoints (Same), the two frames A v2 and B v3 side by side with the Stuck delivery banner and the Attempts column only in v3, and a collapsed Changes on this screen line with a count of 2">
</picture>

<sub>Screenshot from Goodboy 0.68.0</sub>

### Ask for a change

Point at what you want changed by picking elements on the wireframe, then choose this screen or all screens and ask.

### Import wireframe JSON

Bring in a wireframe made elsewhere, with a preview of any fixes before it lands.

On an empty Artifacts page the import sits in **New artifact**. Once the session has artifacts, **New** in the head makes reports and wireframes. The folder icon at the end of the tab row, named **Import a wireframe or show the folder**, holds the import and **Show in Finder**.

### Revisions and Restore

Bring back an earlier plan, report or wireframe as a new revision, with its author, without losing the later ones. When the list doesn't load it says so in plain words with **Retry**.

### Save as and Draw again

Export a wireframe as a folder of pages, or redraw it at the other fidelity.

## Under the hood

This part is for contributors and agents who change the feature.

- Branch Runs tab: it holds runs only. The artifacts of a branch live on this page, grouped by branch (`groupArtifactRowsByBranch`, drawn by `ArtifactBranchList` as `ArtifactWorkGroup`). **Open branch** here lands on that tab (`openBranchWorkTab`).
- Fact card on a row: `artifactStateCardOf` builds the card that opens on the state of a row.
- A plan's Needs you: `artifactStateOf` reads only `plannerQuestionCount`, the open questions of the plan's own planner (`plannerQuestionsOf`). The list rows, the reader and the plan model pass the same count, so a question from another agent leaves every plan where it was.
- Branch return: `ArtifactBranchList` unfolds the saved row before `useRowReturn` scrolls to it. `useArtifactBranchItems` keys provenance retries by state, and `useArtifactMountIds` follows a pending empty or failed read with the latest requested phase. The Back regression is in `apps/desktop/src/features/artifacts/components/ArtifactStudio/byBranch.test.tsx`; retry coverage is in `apps/desktop/src/features/artifacts/hooks/useArtifactBranchItems/index.test.ts`.
