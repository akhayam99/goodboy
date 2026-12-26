import { APPLY_WEBHOOK_PATH, BRANCH_FILES_PATCH } from '../brand/contextDiffPatch';
import type { StoryBranchPhase } from './storyBranchPhase';

type Params = {
  readonly phase: StoryBranchPhase;
};

const FILE = /^(?=diff --git )/m;
const HUNK = /^@@ -1,(\d+) \+1,(\d+) @@/m;
const DB_IMPORT = " import { db } from '../db';\n";
const LOG_IMPORT = "+import { log } from '../log';\n";
const RETHROW = '+    throw error;\n';
const WARNING = [
  "+    log.warn('webhook credit failed', {",
  '+      eventId: event.id,',
  '+      accountId: event.data.accountId,',
  '+    });',
  '',
].join('\n');
const ADDED_LINES = 5;

const FIXED_PATCH = BRANCH_FILES_PATCH.split(FILE)
  .map((file) =>
    file.startsWith(`diff --git a/${APPLY_WEBHOOK_PATH} `)
      ? file
          .replace(
            HUNK,
            (_header, before: string, after: string) =>
              `@@ -1,${before} +1,${Number(after) + ADDED_LINES} @@`,
          )
          .replace(DB_IMPORT, `${DB_IMPORT}${LOG_IMPORT}`)
          .replace(RETHROW, `${WARNING}${RETHROW}`)
      : file,
  )
  .join('');

export const storyDiffOf = ({ phase }: Params): string =>
  phase === 'asked' ? BRANCH_FILES_PATCH : FIXED_PATCH;
