import type { ChangeFile } from '../../../../../file-versions/changeTurnsOf';

export const CHANGE_VERB = {
  added: 'New in',
  modified: 'Changed in',
  deleted: 'Removed in',
} as const satisfies Record<ChangeFile['change'], string>;
