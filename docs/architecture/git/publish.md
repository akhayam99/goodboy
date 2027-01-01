# Publish a folder to GitHub

> **Read this when** you change how a folder that lives only on this computer
> goes online: the plan, the first commit, the new repository, the push, Retry.
> **Not for** pushing a branch of a project that is online already, see
> [pushing.md](../../auto/pushing.md).

`publishProject` (`store/slices/bootstrap/publishProject/`) is the one way a folder
goes online. It holds the folder for the whole time (`withFolderLease`), so no
session writes in it meanwhile. Each step runs only after the one before it:

1. **Read.** `folder_git_publish_plan` reads the files and every commit again. Its
   `listId` is a digest of every path, its state and the commit the folder is at. A list
   that changed since the person looked goes back to them (`changed`) and nothing is
   done. A file with the name of a secret in any commit needs a look first (see
   [Secrets](#secrets)).
2. **Commit.** `folder_git_commit_all` takes the `listId` and reads again. It refuses
   another list, a staged or committed name that was not in it, and a parent commit that
   was not there when the list was read. A failure puts the folder back as it was, but a
   commit that an editor made meanwhile stays.
3. **Create.** The repository is created on GitHub, only for a new repository and
   only with the visibility the person picked. A repository that exists already is
   never taken over.
4. **Link.** `project_link_remote` writes `origin` and asks the address what it
   holds. One with branches is refused.
5. **Push.** `project_publish_main` takes the sha that step 2 answered and pushes that
   one, never forced. When the folder is at another commit it pushes nothing and answers
   `changed`: the panel shows the new list. Then it sets `origin/HEAD`.
6. **Finish.** `setProjectPlace` turns the folder into `repo` in one transaction.

## When a step fails

- **A failure keeps the kind.** The folder still works in place, with its commit. A
  link this try added is taken back (`project_unlink_remote`) unless `main` is up.
- **Retry goes on from where it stopped.** A repository that was created is kept as
  an address, so a second one is never made. Retry sends the same commit, only while the
  plan says that it still holds the whole list (`settledCommit`). Otherwise the panel
  shows the new list and **Publish** in the place of **Retry**. When `main` is up, Retry
  only finishes.
  It sends only the ticks that the list, read again, still offers (`offeredChoiceOf`).

## Secrets

- **A secret name in the history** (`folder_git/history.rs`) is listed with every
  version of it, the one not committed yet included. The person reads the text and ticks
  the file. The tick is the path and the blob ids, lives while the panel is open and is
  never saved, so a changed file asks again. Rust checks it before the commit, on what
  the commit holds and before the push. A version that holds a private key or a token we
  know has no tick, and Rust refuses it whatever it is sent
  (`folder_git/secret_contents.rs`).
- **A new file that may hold a secret** (`secrets.yaml`, `prod.env`) has a row of its own
  in the list, left out until it is ticked. Its tick counts for the push too. One that
  holds a real key can't be ticked.
- **A password never leaves Rust.** The address comes back without one, and a replaced
  `origin` waits in the git config of the folder as `goodboy.previousorigin`.
