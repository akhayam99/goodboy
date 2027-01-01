# ADR 001: workspaces became projects, and the workspace is the container

> **Read this when** an old name in the schema or the code confuses you:
> workspace, composite, `session_worktrees`. **Not for** what the objects mean
> today ([concepts.md](../concepts.md)) or how migrations run
> ([migrations.md](../architecture/migrations.md)).

Status: accepted, shipped in 0.2.0 (migrations m117 through m131).

Through 0.1.x the thing you connected was called a workspace: one repository, one
folder, or a composite of several. One word had three meanings, so the container
and the leaf got a name each.

| Before 0.2.0                     | Today                                         |
| -------------------------------- | --------------------------------------------- |
| `workspaces`, the leaf           | `projects`, of kind `repo` or `folder`        |
| kind `simple`                    | kind `folder`                                 |
| composite workspace              | `workspaces`, the container of its projects   |
| a single repository              | a workspace with one project of the same name |
| `session_worktrees` by workspace | `session_worktrees` by `project_id`           |

- It is a rename, not an alias. Keeping both names would have kept the old words
  alive in every query and every new feature.
- No 0.1.x build can read a database from m117 on: the table it calls
  `workspaces` holds projects. The way back is the copy taken before a migration.
