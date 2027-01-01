# Providers

> **Read this when** you change how Goodboy finds, signs in, starts or picks a
> provider CLI or its models. It says which page to open. **Not for** how the
> model picker groups and shows models, see [model-picker.md](model-picker.md),
> or adding a provider, see [add-a-provider.md](recipes/add-a-provider.md).

Goodboy runs tasks on the coding agents a person already pays for.

## How providers work

- A provider is a CLI on the machine, or an API key that runs through OpenCode.
  Goodboy finds the CLI on the `PATH`, starts it in the background and reads
  what it prints.
- Goodboy runs the provider's own sign-in, so credentials never pass through
  Goodboy. API keys sit in the system keychain.
- One row per provider says what the app knows about it, in a Rust table and a
  TypeScript table that a test keeps equal. Code branches on a flag of that row,
  never on a provider id.
- A provider's standing comes from probes and real runs together. Three refused
  runs in 10 minutes open a breaker that keeps automatic routing off it.
- Each workspace orders its providers, each On, Backup only or Off. One resolver
  answers which provider, model and effort run, and every screen prints that
  answer.
- No page sets a model for a role or a task. The Lead asks for a weight and an
  effort, and the app picks.
- Models live in the code catalogs. Auto names a rung of a model line, so a new
  model reaches Auto by itself.
- Every turn sends the session's permission mode to its CLI. A mode a CLI can't
  honor runs as the next stricter one.

## Pages

- [connect.md](providers/connect.md): what a person does to connect, disconnect
  or switch an account, or to fix a provider that does not connect.
- [sign-in-checks.md](providers/sign-in-checks.md): the provider tables, Connect
  from the inside, how a check is read, the standing and the breaker.
- [provider-page.md](providers/provider-page.md): the page of a provider.
- [models-settings.md](providers/models-settings.md): Workspace, Models: the
  order, the weights, the Lead model.
- [routing.md](providers/routing.md): which provider, model and effort run.
- [models-and-effort.md](providers/models-and-effort.md): a model ships or
  retires, a price, an effort level, a CLI version floor, a model an account
  can't use.
- [cli-flags.md](providers/cli-flags.md): the arguments, environment and prompt
  channel of each CLI, and the trust of a repository's agent config.
- [permission-modes.md](providers/permission-modes.md): what a permission mode
  becomes on each CLI, MCP tools, a once allow.
- [usage-limits.md](providers/usage-limits.md): usage windows, free resets,
  spend and room.

What another model gets of a conversation that moves to it is in
[routing-and-prompt.md](turns/routing-and-prompt.md).
