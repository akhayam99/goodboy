# Create a task on a host

> **Read this when** you change how a thread or a mail becomes a task on Linear,
> Jira, GitLab or GitHub: the target, a lost answer, a second press. **Not for**
> reading the tasks of a host, see [inbox.md](../features/inbox.md).

`features/tracker-create/` writes one task from a thread or a mail to Linear,
Jira, GitLab or GitHub. Bitbucket is left out: its issue tracker is gone, and
its API has no path for one. Each host has a `create_issue.rs` with one shape:
`<host>_create_issue`, `<host>_issue_places` for the team, project or repository
field and, on Linear, Jira and GitLab, `<host>_issue_people` for the person
field. Jira also has `jira_issue_kind`, which names the fields a project wants
that the sheet cannot fill.

- **The target is on the sheet.** The write carries the workspace, the container
  and the text it shows. The text ends with the link of the source, and with the
  attribution line when the workspace has it on; both are drawn under the field
  as they are sent. The write does not wait for the draft when the person typed
  both the title and the text, and a draft that comes later is dropped
  (`useTaskWords`).
- **Words that are not public choose no place.** `TaskSource.isPublic` is true
  only for a Slack channel that Slack called public, and never for a mail.
  Without it `useTaskPlace` leaves the place empty, even when there is one place
  only, the connection names one or one was used before.
- **What the host said, and nothing else.** `isPublic` of a place comes from the
  `visibility` of GitHub and GitLab, and is null for Linear, Jira and a host
  that left it out. A GitHub repository of the workspace that the list leaves
  out is asked apart with `gh repo view` (`readIsPublic`). `isCut` says that the
  host had more places than the list holds: 200 on GitHub, 250 on Linear, 1,000
  on Jira and 2,000 on GitLab. `isPersonLost` says that a person was asked for
  and the answer of GitLab has no assignee. It is not read on Linear and Jira.
- **One task per source.** `integrations/new_issue/flight.rs` holds the board of
  the process: a second press or a second window for the same source link gets
  `busy`. Before a write it looks at the 50 newest issues of the container for
  that link and answers `already_made` with the key, unless the sheet already
  showed that task.
- **A lost answer is a doubt, never a retry.** A write is sent once. When the
  answer is lost the same look settles it, and when that look finds nothing the
  answer is `unconfirmed`: the sheet says so and offers the host's page. A
  failure of the look before the write is `unreachable`, and nothing was sent.
- **A key that only reads** is told apart from a wrong key (`read_only`,
  `bad_key`), so the sheet offers the connection and not a retry.
- **GitHub** makes a task with no person, so the sheet has no such field there
  and reads no list of people (`hasPeople` of `useTaskPlace`). `gh issue create`
  takes the repository, the title and the text. `--assignee`, `--web`,
  `--body-file` and `gh issue edit --add-assignee` stay refused
  (`gh_allowlist.rs` tests).

The container chosen last is kept in memory per channel (`remembered/`), and a
restart forgets it. For words that are not public only its host is used.
