# Cloning from a host

> **Read this when** you change how setup clones a repository: the addresses it
> takes, the login it uses, where it writes, cancel. **Not for** adding a folder
> that is on disk already, see [mounts.md](../mounts.md).

Setup clones through `repo_clone.rs`, the one clone path in the app. It knows
three hosts by domain (`github.com`, `gitlab.com`, `bitbucket.org`) and accepts
`https://`, `git@` and `ssh://git@` addresses with an owner and a name; GitLab
also takes subgroups. Any other address, a `/tree/` link or a leading dash is
refused as `unknown_source` before a process starts.

## The probe

`clone_probe` asks before it clones.

1. `git ls-remote` runs with prompts and askpass off, without `--exit-code`, so
   a reachable repository with no refs counts as reachable. A reachable
   repository clones with plain git, which covers a public one.
2. When that fails and the cause is not the network, the probe reads the login
   each host already has: `gh auth status` for GitHub, `glab auth status` for
   GitLab, and `git credential fill` for Bitbucket, which counts only when the
   helper returns a password.
3. GitHub and GitLab then clone through `gh repo clone` or `glab repo clone`, so
   the login of the CLI is used. Bitbucket has no CLI route: a refused clone
   there means the credential helper holds nothing usable.
4. No login ends in `auth_refused`, and the app answers with one line naming the
   command to run in a terminal. A key saved in Accounts never reaches a clone.

- **The host is always named.** A bare `owner/name` could resolve to another
  default host, so git gets the normalized remote of the domain (an `ssh://` or
  `git@` address is rebuilt from the validated domain, `www.` dropped), and the
  CLIs get the full `https://<domain>/<path>.git` URL plus `GH_HOST` or
  `GITLAB_HOST`.
- **The output is English.** Every probe and clone runs with `LC_ALL=C` and
  `LANGUAGE` removed, so the phase and failure readers never meet a translated
  line.

## The clone never touches what is there

`clone_repository` takes a request id, streams `clone-progress` events and stops
on `clone_cancel`.

- **The destination must not exist.** An existing folder, empty or not, a file
  or a symlink (even a dangling one) is refused (`destination_not_empty`, or
  `destination_not_a_folder` for a file). `clone_free_destination` returns the
  next free `-2`, `-3` name.
- **Git writes in a staging folder.** The request creates
  `.<name>.clone-<request id>` with an atomic `create_dir` in the canonical
  parent, so no other request or person owns it.
- **The move is exclusive.** On success the staging folder takes the name of the
  destination with a rename that never replaces (`proc/rename.rs`). A
  destination created in the meantime is left as it is: the staging folder is
  removed and the answer is `destination_not_empty` with a free name offered.
- **The folder is checked before it is removed or renamed.** The request records
  the device and inode of the staging folder and the canonical parent, and reads
  both again. On a mismatch (a replaced ancestor, a swapped folder, a symlink at
  the top) nothing is deleted or moved, a warning is logged and the answer is
  `failed`. A swap between the check and the call is still possible; it needs
  write access to the parent.
- **Cleanup runs on a panic too.** A drop guard releases the staging folder, the
  child and the admission entry.
- **No window sees git's own text.** A progress event carries a typed phase and
  a percent, so a line that holds a credential can't reach it.
- **The answer carries the real path**, the canonical parent plus the name, not
  the string the webview sent.

## Cancel, quit and wipe

- A cancel is remembered by request id, so one that arrives before the child
  starts is honoured and the clone never runs. At most 32 are kept, and the
  webview sends a cancel only for a request it has invoked.
- Shutdown closes admission under the lock admission takes, then kills the
  children and removes the staging folders, so a later `clone_repository` is
  refused as cancelled.
- `db_wipe` opens admission again with a new generation. A call records the
  generation when it is invoked, so one queued before the shutdown never starts
  after the wipe.
- The webview drops an answer whose token is no longer current, rechecks it
  after every await, and locks the fields while a request is in flight. Leaving
  the step cancels a running clone.
