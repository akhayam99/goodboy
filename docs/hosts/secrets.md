# Where a stored secret may go

> **Read this when** a call carries a stored token, you save, swap or delete a
> key, or you load an image or a video from a host. **Not for** how a process
> gets its environment, see [environment.md](../architecture/environment.md).

## The address of a call

The webview never picks the host a stored secret travels to.

- **The address is compared first.** The GitLab host, the Jira site and email
  and the Bitbucket workspace slug and email still arrive as command arguments,
  but `integration_credentials::require_bound` compares each one with the config
  of the binding (`host`, `siteUrl`, `email`, `workspaceSlug`) before the token
  is read. A value that differs, or a binding with no config, fails with
  `unbound_value` and the request is never sent. Case, surrounding spaces and a
  trailing slash are ignored.
- **A check before a binding exists** (`gitlab_token_proof`,
  `gitlab_validate_connection`, `jira_validate_connection`,
  `jira_list_projects`) takes an explicit address. A key typed or pasted in the
  call goes to that address. A stored key goes only to an address it is known to
  use: the `host` or `siteUrl` of any binding of that credential, or the address
  its account was saved with (`secret_to_verify_at`). Any other address fails
  with `unbound_value` before the key is read.
- **A stored key with no known address**, such as a Jira account no workspace
  uses anymore, goes to the address the person writes.
- **A key of one tool is never read for another.** `load_tool_image` applies the
  same check for Jira, so the image host it trusts is the bound site.

## Attachment hosts per provider

`load_tool_image` and `probe_tool_media` (both in `remote_image.rs`) send the
token of the connected tool to that tool's own attachment addresses and to no
other. A bare address is asked for its type once, then drawn as an image or as a
video poster row. **Play** on that row calls `fetch_remote_media`
(`remote_media.rs`), which goes through the same hop, so the list below governs
it too: the token goes to the provider's attachment host only and never on the
redirect. It takes `video/mp4`, `video/webm` and `video/quicktime` up to 50 MB;
a larger or refused video shows its reason in place with **Play** as the retry
and **Open on the host**. Nothing is fetched before Play, and a body that lands
after the video left the page is dropped.

The address that gets the token:

- **GitHub:** `github.com/user-attachments/assets/`. Redirect: one hop to
  `private-user-images.githubusercontent.com`, no token on it.
- **Linear:** `uploads.linear.app`. Redirect: none.
- **Jira:** `/rest/api/3/attachment/content/` on the bound site only. Redirect:
  none.
- **GitLab, Bitbucket:** no attachment host is named. Redirect: the media row
  opens on the host.

A body from GitLab or Bitbucket loads only after you press **Load**, through
`fetch_remote_image` and with no token. A failed load shows its reason in place
and an **Open on the host** button that goes through the router. A late answer
for an address that left the page is dropped.

## Saving and swapping a key

`secret_set` and `secret_delete` accept only `provider_credential.<id>`, where
the id is 1 to 64 letters, digits or dashes. Every other keychain slot
(integration credentials, legacy slots) is written by Rust alone.

`integration_binding_replace_secret` swaps the key of a connected tool without
touching the connection. It names the workspace, the tool and the credential the
page read, refuses a workspace binding that now points at another credential,
and rewrites only that credential's keychain slot and cache. The store runs the
host's validate command with the new key first (`verifyKey`), so a key the host
refuses is never saved. GitHub keeps its own token commands.
