# Goodboy (Claude-specific notes)

> **Read this when** Claude is working in this repository and needs guidance
> that only applies to Claude. **Not for** shared code or process rules (see
> `AGENTS.md` and `CONVENTIONS.md`).

@AGENTS.md

The import above loads the rules each session. This file holds only what is specific to Claude.

## Claude-specific notes

- Worktrees (`.claude/worktrees/`) and personal skill files under `.claude/` stay local. Never commit them.
- Planning docs at the repo root (`*_PLAN.md`, `*_PROMPT.md`) are gitignored. Keep them out of commits.
- Auto-memory does not replace the page that owns a fact.
- Background Bash commands can be killed when a turn ends. Poll CI and release builds with a foreground until-loop, never `run_in_background`.
- For a plan, a report or a review page, use the house-style skill when it is installed. Otherwise ask for the format.
