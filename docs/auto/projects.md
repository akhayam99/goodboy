# Lead projects and mounts

> **Read this when** you change how a Lead attaches a project (the `mount`
> block), the project ask in its chat, or how a child of the tree gets the
> folder it works in. **Not for** how a single agent picks its folders
> ([mounts.md](../mounts.md)) or the Add a project row itself
> ([permissions.md](permissions.md)).

## The mount block

`mount` attaches a workspace project on the branch the user named (`project`,
optional `branch`, `reason`; `parseMountSpec`). It is how "create a worktree on
app-web with branch X" is done: the worktree is the deliverable, so no
implementer runs `git worktree add`.

`applyMountBlock` follows the Add a project row through the `mountProject` port
(`mountAutoProject`, which calls `ensureProjectMounted` with the branch as
written):

| Row                                  | Mount                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------- |
| Allow (levels 4 and 5)               | At once                                                                    |
| When the session allows it (level 3) | Only inside the materialization allowance of `mountTaskFolders`, else asks |
| Ask (levels 1 and 2)                 | Always asks                                                                |

The result is a `refusal` row with a `mount` note (`state` `ask` or `done`), so
replay, recovery and one row per turn work as for a refused delegate. An unknown
or ambiguous project falls back to the folder list.

- A done mount has the code `mounted` (`AUTO_MOUNTED_CODE`): it is no refusal,
  adds no strike to the streak or line to the tail or rail, and the delivery lists
  it under DONE.
- One reply can hold several mount blocks, one for each branch
  (`parseAutoMountBlocks`), and each writes a row of its own.
- A project that is here on another branch gets one more folder, on the branch the
  block names. No folder is switched.
- A branch git holds in a folder outside the session cannot be opened twice: code
  `mount_elsewhere`, with the path of that folder.
- A project that works in its folder has nothing to attach. The answer has the code
  `mounted` too: "harborline works in its folder, at <path>. Go on there."

`openProjectBranch` owns the way to a branch, for the block and for the card. The
first folder of a project goes through `ensureProjectMounted`. Every other one goes
through `forkAutoBranch`, which looks in this order: a folder of the session on that
branch, a closed one it opens again, a branch that exists (as written, or with the
prefix of the project), a new branch. The start of a new branch is the newest base of
the remote (`create.rs`). A folder counts for its branch only while git has that branch
in it (`isFolderOnBranch`): one that an agent or the user moved to another branch keeps
its work, and the branch gets a folder of its own. The exact name wins over the same name
with a prefix (`foldersNamedOf`). When the branch existed already, the line to the Lead
says that it keeps its commits. The project is looked up in the owning session's workspace
only (`knownMountOf`), never a same-named repository elsewhere.

## The project ask

A `mount_ambiguous` or `mount_missing` refusal is asked instead (`projectAskOf`,
`LeadProject`). A chat reply answers too.

When the refusal comes from a `mount` block, or from a writer whose `mount` names
a known workspace project not added yet (`refusalMountNote`), the ask is
**Mount payments-api?**, one line on the worktree to be
created, the primary **Mount payments-api** (a failure keeps the card with the
reason), then **Another project**, **Answer without a project** and **Decline**. The
card says the verb "mount"; the `jargon-copy` guard bans only the noun on screen.
The click mounts on the named branch and tells Auto "Mounted payments-api on
ak/feat-new-explore. Go on with my request.". A mount done at once draws one line
(`mountedLineOf`) until Auto's next turn takes the row.

Otherwise "Where should the Implementer work?" lists the places of the session as rows: a
project that works in its folder first, with "In the folder" ("Folder missing" when it is
gone, and then the primary is off), then the projects on a branch, with the branch.
**Another project**, drawn only when the workspace has a repository to add, opens the list with a search over the workspace's other
projects, where more than one can be picked; the primary
follows the choice (**Use payments-api**, **Use both**, **Use 3 projects**)
beside **Answer without a project**, with **Decline** as a quiet verb (the
`projectAsk` registry kind, drawn by `ObjectActionVerb`). The answer is a message
through `sendTurn` ("Use payments-api and ledger-core: start one Implementer per
project."). A project not in the session is mounted first
(`ensureProjectMounted`), and a failure keeps the ask with the reason. The ask
folds to one line in the window that answered.

## The mount of a child

`pickAutoMount`:

1. A named mount wins.
2. A reader without one works in the tree's primary mount.
3. A writer without one gets the only usable mount, else `mount_ambiguous` (Auto
   never guesses a write) or `mount_missing`.

A reader that names an area with several folders gets the primary one, with a note; a
writer is refused `mount_ambiguous`.

Before `mount_missing`, `pickChildMount` mounts the area a child names (`area`, or
`mount` as alias), for a reader as for a writer, once per session through
`mountTaskFolders` ([new-worktree.md](../mounts/new-worktree.md#who-picks-the-folders)), unless Add a
project is Ask: the user decides there. The pick then runs again. With no area named and Add a project not Ask, a writer picks folders as a
single agent does: the only repo, a linked task's repo, or repos its task names
exactly. Past the session's allowance a mount proposal waits for the user. An area
that is no project of the workspace is refused with a line saying so.

A Lead child cannot add a project or fork a mount itself: a `materialize` request in its
turn and the `fork` verb in a Lead session are refused, and the child closes saying
which project the work needs. A child with no open attempt gets no turn: a mount
continuation for it is dropped (`isSettledLeadChild`), so a settled child runs
again only when the Lead delegates again.

A close that says it committed while the app attributes no changed file to a
writer's attempt carries a line saying so in the result the Lead reads
(`renderDelegationResult`).

### A project that works in its folder

`folderPlacesOf` lists the `folder` projects of the workspace that have no mount in the
session. Each one is a place with the id `folder:<projectId>` (`folderPlaceIdOf`), no branch
and no row in `session_worktrees`. The `loadMounts` port returns the mounts, then the places,
and the MOUNTS line names both. `pickTaskFolder` runs before anything is mounted:

| Workspace                | A writer that names nothing                                    | A reader that names nothing |
| ------------------------ | -------------------------------------------------------------- | --------------------------- |
| One folder               | That folder, no question                                       | The same                    |
| Several folders          | The folder its task names, else the question                   | The first                   |
| Folders and repositories | The mounts, then a repository its task names, then such folder | The primary mount           |

- A `branch` in a folder, and a `git` or `scribe` agent there, go back to the Lead with
  `spec_invalid`: no card asks the user about something the Lead got wrong. `publish` and
  `merge` are dropped with a note.
- At the start `launchPlaceOf` reads the place again. A folder that is gone, or a project that
  works on branches now, ends the attempt `blocked` with a sentence (`PLACE_LOST_REASON`). A
  folder that moved starts at its new path.
- The turn gets `folderTarget`, never `mountTarget`. No snapshot, remote head or branch line is
  read.
- A start that took too long is cancelled first (`cancelStart` in `startDeliveredTurn`), then
  answers `lease_busy`. One that got through meanwhile counts as started.
- A reviewer reads the files this session changed there in its brief (`readSessionChanges`).

### A branch of its own

A child with a `branch` gets the folder of the project that is on it, else a new one
(`pickBranchMount`, `forkAutoBranch`), made from the project's base before the child
is admitted. The name takes the branch prefix of the project. The setup of the folder
runs on its own: the child waits in `accepted` and reads "Preparing its folder", and
`launchChildren` starts it once `mountReadiness` lets go, with the failed setup in its
brief. A restart drops that wait and starts the child.

- Add a project at Ask refuses it and says the agents take turns without it.
- A branch that exists already is opened with its commits, and the child's note says so.
- A branch open in a folder outside the session is refused with the path of that folder.
- A continue or a proposal cannot carry a `branch`.
- Two writers of one batch in one folder, or one that joins an open writer, come back
  with a note that they take turns (`sharedFolderNotesOf`).
- A writer that stops to ask frees the folder. The next one starts there with a line in its
  brief that says to keep the work it finds (`pausedWorkNoteOf`).
- A writer whose work belongs on another branch returns with `needs="branch"`.
