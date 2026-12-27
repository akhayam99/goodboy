import type { ProviderPlatform } from '@goodboy/types';

type Params = {
  readonly platform: ProviderPlatform;
};

const FOLDERS = 'Claude Code keeps them in ~/.claude/projects, Codex in ~/.codex/sessions.';

const STEPS = {
  darwin: 'In the file window press Shift+Command+G and paste the folder.',
  linux: 'In the file window press Ctrl+L and type the folder.',
  win32: 'Both folders are inside your user folder.',
} as const satisfies Record<ProviderPlatform, string>;

export const sessionFolderHelpOf = ({ platform }: Params): string =>
  `${FOLDERS} ${STEPS[platform]}`;
