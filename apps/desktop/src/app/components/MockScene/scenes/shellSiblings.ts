import {
  brandId,
  type IsoDateTime,
  type ProjectId,
  type ProviderRunId,
  type Session,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly projectId?: ProjectId | undefined;
  readonly idPrefix: string;
  readonly now: IsoDateTime;
  readonly exceptGoal?: string;
};

type MinutesParams = {
  readonly now: IsoDateTime;
  readonly minutes: number;
};

const agoOf = ({ now, minutes }: MinutesParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(Date.parse(now) - minutes * 60_000).toISOString() });

const GOALS: ReadonlyArray<Readonly<{ goal: string; minutes: number; isRunning: boolean }>> = [
  { goal: 'Stop retried webhooks posting a second credit', minutes: 12, isRunning: true },
  { goal: 'Show the retry state of a stuck delivery', minutes: 95, isRunning: false },
  { goal: 'Warn merchants before a payout hold', minutes: 210, isRunning: false },
  { goal: 'Per-tenant limits on the public API', minutes: 380, isRunning: false },
  { goal: 'Bump the lockfile after the security patch', minutes: 1500, isRunning: false },
];

export const shellSiblingsOf = ({
  workspaceId,
  projectId,
  idPrefix,
  now,
  exceptGoal,
}: Params): ReadonlyArray<Session> =>
  GOALS.filter((entry) => entry.goal !== exceptGoal).map(({ goal, minutes, isRunning }, index) => ({
    id: brandId<SessionId>({ value: `${idPrefix}-sibling-${index}` }),
    workspaceId,
    goal,
    state: isRunning
      ? {
          kind: 'running',
          runId: brandId<ProviderRunId>({ value: `${idPrefix}-sibling-run-${index}` }),
          startedAt: agoOf({ now, minutes }),
        }
      : { kind: 'idle', lastActivityAt: agoOf({ now, minutes }) },
    contextSlots: [],
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    workflowRuns: [],
    autoRun: false,
    titleUserEdited: true,
    ...(projectId === undefined ? {} : { activeProjectId: projectId }),
    createdAt: agoOf({ now, minutes: minutes + 20 }),
    updatedAt: agoOf({ now, minutes }),
  }));
