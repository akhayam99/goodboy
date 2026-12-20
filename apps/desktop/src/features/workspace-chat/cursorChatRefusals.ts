import { NAMES } from '../../shared/utils/names';

export const CURSOR_CHAT_REFUSALS: ReadonlyMap<unknown, string> = new Map([
  [
    'cursor_project_rules',
    "Cursor can't answer here: the projects set their own Cursor permissions. Pick Claude or Codex",
  ],
  [
    'cursor_project_hooks',
    "Cursor can't answer here: the projects run their own Cursor hooks. Pick Claude or Codex",
  ],
  [
    'cursor_config_untrusted',
    `Cursor can't answer here until you trust the agent config of a project in ${NAMES.workspacePage}, ${NAMES.rules}`,
  ],
  ['cursor_rules_unwritable', "Couldn't write the read-only rules for Cursor, so nothing was sent"],
]);
