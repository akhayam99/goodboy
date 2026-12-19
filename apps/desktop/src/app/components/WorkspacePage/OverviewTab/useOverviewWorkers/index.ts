import { useMemo } from 'react';
import type { Workflow, Workspace } from '@goodboy/types';
import { SETTING_PROFILE_NAME } from '../../../../../features/settings/settings';
import { impactWindowStart } from '../../../../../features/impact/lib';
import { EMPTY_ARRAY, useAppStore, useSessions } from '../../../../../store';
import { workersOf, type WorkerRow } from '../workersOf';

type Params = {
  readonly workspace: Workspace;
};

const NO_WORKFLOWS = EMPTY_ARRAY as ReadonlyArray<Workflow>;

export const useOverviewWorkers = ({ workspace }: Params): ReadonlyArray<WorkerRow> => {
  const name = useAppStore((state) => state.settings[SETTING_PROFILE_NAME] ?? '');
  const templates = useAppStore((state) => state.phaseTemplates[workspace.id] ?? NO_WORKFLOWS);
  const allSessions = useSessions();
  const roles = workspace.profile?.roles ?? EMPTY_ARRAY;
  return useMemo(
    () =>
      workersOf({
        name,
        roles,
        workflows: templates.filter((workflow) => workflow.deletedAt === undefined),
        sessions: allSessions.filter((session) => session.workspaceId === workspace.id),
        sinceMs: impactWindowStart({ windowId: 'last30', nowMs: Date.now() }),
      }),
    [allSessions, name, roles, templates, workspace.id],
  );
};
