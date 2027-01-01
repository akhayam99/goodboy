# Reads behind the diff

> **Read this when** you change what the diff reads from git: the two sides of
> a file, the version you viewed, where a name is used. **Not for** how the
> diff is drawn or reviewed, see [review.md](../../features/review.md), or how a
> git process starts, see [git.md](../git.md).

## Diff file sides

`worktree_file_sides` reads local file contents for unchanged context
expansion (`apps/desktop/src-tauri/src/worktree/file_sides.rs`).

- An omitted old revision uses the same configured merge base as the branch
  diff; an omitted new revision reads the working file. Explicit revisions are
  resolved before reading their git objects.
- The missing first parent of a root commit, and a missing file, are an absent
  side.
- The `:0` revision names the index, so staged and unstaged comparisons read
  their own sides.
- A detected rename or copy reads the old path for the old side, following the
  repository's diff configuration.
- The read rejects absolute paths, traversal and symlinks outside the
  worktree, including a missing file below an escaping symlink.
- Either side over 2 MB or 20,000 lines, or holding invalid UTF-8 or NUL bytes,
  makes the whole result too large, with no text.

The frontend loader names the worktree and revision pair, fetches once per file
and diff refresh, and discards late results after its source changes.
`features/diff/hooks/useFileSides` owns the expansion cache and retry state.

## Identifier peek

`worktree_change_facts` (`apps/desktop/src-tauri/src/worktree/change_facts.rs`)
says if Changes could take back a change to a file, and gives the text a whole
write would replace. It reads only inside the folder, up to 256 KB, and never a
file whose name may hold secrets. The permission cards and the phone read it.

`worktree_grep_word` (`apps/desktop/src-tauri/src/worktree/grep.rs`) backs the
double click on a name in a diff line.

1. It refuses a word that is not an identifier of 2 to 128 characters
   (`A-Za-z_$` first, then `A-Za-z0-9_$`) before any process starts.
2. It runs `git grep -n --column -z -w -I -F --untracked -e <word> --` in the
   worktree through the `Git` helper, with an argument array and a 3 second
   deadline.
3. It keeps the first 300 matches (`truncated` says more existed) and trims
   each line to 240 characters. Exit 1 is an empty list.

The definition guess is `features/diff/lib/definitionOf.ts`. It reads
declaration keywords for TS and JS, Rust, Python and Go, and also recognizes TS
and JS method signatures with a body on the same line and Go receivers. It does
not resolve imports or establish symbol identity across scopes. Definitions
under dependency and vendor directories or in lockfiles do not qualify, and
without a project definition the popover hides all uses.
`features/diff/hooks/useIdentifierUses` keeps only the latest answer.

## The version of a file you viewed

`worktree_save_viewed` and `worktree_diff_since_viewed`
(`apps/desktop/src-tauri/src/worktree/viewed.rs`) let Changes show only what is new.

- The save runs `git hash-object -w` on the files of the worktree. It writes loose
  objects and nothing else: no index, no ref, no file.
- A path outside the worktree is refused. A link, a folder, a deleted file and a file
  over 2 MB are left out.
- The diff goes from the saved object to the file on disk. An object git has cleaned
  away gives no answer, never an error.
