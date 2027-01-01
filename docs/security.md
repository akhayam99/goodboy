# Security, the code behind the promises

> **Read this when** you change a request, a secret, a permission, a window
> command, a browser tab or a report, and need the wall that
> [SECURITY.md](../SECURITY.md) promises and the test that holds it. **Not for**
> what Goodboy does with a person's data, in words for that person: that is
> SECURITY.md itself.

SECURITY.md is the promise. These pages say which code keeps it. A change that
makes a sentence there false changes that sentence in the same commit, and a new
request, a new receiver of data or a new file that holds personal data is a new
sentence there first.

- [requests.md](security/requests.md): read it when you add or change a request,
  a timer that reads a host, an image or video from outside, or the list of
  allowed hosts.
- [app-walls.md](security/app-walls.md): read it when you add a window command,
  a pragma, a git argument from the window, a content policy, or anything that
  opens or runs a file.
- [reports.md](security/reports.md): read it when you change the bug report, its
  filter, the crash record or a local log.
- [browser-tabs.md](security/browser-tabs.md): read it when you change what a
  web page can reach, or what can be read out of a tab.
- [browser-acts.md](security/browser-acts.md): read it when you change what an
  agent can press, type or attach in a lent tab, and when it asks.
- [passkeys.md](security/passkeys.md): read it when you change how a tab makes
  or uses a passkey.

Other pages own their part of the same promise:

- keys and tokens in a turn's environment:
  [environment.md](architecture/environment.md)
- text written by strangers, in a prompt and on screen:
  [untrusted-text.md](architecture/untrusted-text.md)
- what a log line may hold: [logging.md](architecture/logging.md)
- which files an agent can reach: [file-access.md](architecture/file-access.md)
- the config of a repository that can run code:
  [cli-flags.md](providers/cli-flags.md#repository-agent-config)
- the phone: [companion.md](companion.md)
