import type { ReadOnlyUnheldReason } from '@goodboy/core/providers';

type Params = {
  readonly name: string;
  readonly reason: ReadOnlyUnheldReason | null;
};

const WHY: Readonly<Record<ReadOnlyUnheldReason, string>> = {
  opencode_unproven: "OpenCode didn't confirm Read only. Update it or pick another provider.",
  antigravity_old: "This Antigravity can't hold Read only. Update it or pick another provider.",
  cursor_repo_rules:
    'The .cursor/cli.json of this repository replaces the Read only rules. Pick another provider.',
  codex_connectors_unknown:
    "Codex didn't list its connectors, so Read only can't hold. Pick another provider.",
  acp_no_mode: 'This agent has no read only mode. Pick another provider.',
};

export const readOnlyUnheldLineOf = ({ name, reason }: Params): string =>
  `Nothing started. ${reason === null ? `${name} can't hold Read only here.` : WHY[reason]}`;
