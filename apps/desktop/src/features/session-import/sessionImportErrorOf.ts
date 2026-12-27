import type { SessionImportRefusal } from '@goodboy/core/session-import';

type Params = {
  readonly reason: SessionImportRefusal | 'too-large';
};

const ERRORS = {
  'not-session': "This isn't a Claude Code or Codex session file.",
  'no-messages': 'This file has no messages to import.',
  'too-large': 'This file is over 200 MB, the limit for an import.',
} as const satisfies Record<Params['reason'], string>;

export const sessionImportErrorOf = ({ reason }: Params): string => ERRORS[reason];
