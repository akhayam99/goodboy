import type { Database } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { joinInstructions } from '../../../shared/utils/joinInstructions';
import { updateRunGuidance } from './updateRunGuidance';

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly rules: string;
};

type RowParams = {
  readonly text: string;
  readonly rules: string;
};

const withRules = ({ text, rules }: RowParams): string =>
  text.trim() === '' ? text : joinInstructions({ guidance: text, workingRules: rules });

export const addRulesToOpenRuns = ({ db, workspaceId, rules }: Params): Promise<void> =>
  updateRunGuidance({
    db,
    workspaceId,
    change: ({ agents }) => {
      const entries = Object.entries(agents);
      const next = entries.map(([agentId, text]) => [agentId, withRules({ text, rules })] as const);
      const isSame = next.every(([, text], index) => text === entries[index]?.[1]);
      return isSame ? agents : Object.fromEntries(next);
    },
  });
