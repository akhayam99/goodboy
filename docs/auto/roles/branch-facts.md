# Branch facts for a Scout

> **Read this when** you change the `facts` field of a Scout spec or what the
> app reads about a branch and its pull request before the Scout starts. **Not
> for** the rest of a brief ([returns.md](../returns.md)) or how a host is read
> ([hosts.md](../../hosts.md)).

## The facts

A scout may run `git log` or `gh pr view` itself, but facts read for it before it
starts cost no turn. So a scout spec may carry `"facts":["<mount id>"]`, up to
`AUTO_FACTS_MOUNTS_MAX` (4). A question about a pull request's state goes to a
scout, never a writer.

`resolveDelegateChild` calls `gatherBranchFacts` before the kickoff. Per mount
the `readBranchFacts` port reads the commits since the base, the pull or merge
request, its open review threads and its checks, on GitHub, GitLab and Bitbucket
(`makeBranchFactsReaders`, through `pullRequestPortFor` and the review source
threads, as the Branch page does). Each reader resolves the mount it is asked
about, never the active one: the host from `mountRequestHostOf`, the request
stored for that `mountId` (`mountGithub`, or `mountRequests`), the GitHub
threads from that mount's detail (`refreshSessionPrDetail`, checked against the
request number).

- No request reads "none is open". A request or detail not read reads "Facts not
  available: reason", never "none", and the scout still starts.
- The request line carries the host's head commit (`headSha` of the live
  `PullRequestView`) and the checks in the Branch page's words (`checksWordOf`:
  "2 failing", "1 running", "none reported", or "not read" when the host did not
  answer). The checks line says it is not matched to that commit, since a push
  between the reads can mix commits.
- `composeBranchFacts` renders a `**Facts**` section capped by
  `AUTO_FACTS_CHARS` (6,000, split across mounts) with per-list caps in
  `limits.ts`. A read slower than `AUTO_FACTS_FETCH_MS` (30 s) is cut and
  marked, and a late answer is dropped.
- An unknown mount id refuses `mount_missing`; `facts` on any job but a scout is
  dropped.
- The ids live in `request_json.facts`, so a retry reads the facts again. They
  are the state at that moment, never a live view. The scout argv does not
  change.
