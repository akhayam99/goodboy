import type { SessionImportTool } from '@goodboy/types/session-import';

type Params = {
  readonly tool: SessionImportTool;
};

const LABEL = {
  'claude-code': 'Claude Code',
  codex: 'Codex',
} as const satisfies Record<SessionImportTool, string>;

export const importToolLabelOf = ({ tool }: Params): string => LABEL[tool];
