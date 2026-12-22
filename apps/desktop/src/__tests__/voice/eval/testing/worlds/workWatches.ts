import type { VoiceWatchCondition, VoiceWatchRecord, WorkspaceId } from '@goodboy/types';
import type { WorldBuilder } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workDayAt } from './workDayAt';

type Params = {
  readonly id: string;
  readonly workspaceId: WorkspaceId;
  readonly condition: VoiceWatchCondition;
};

const watchOf = ({ id, workspaceId, condition }: Params): VoiceWatchRecord => ({
  id,
  turnId: 'turn-earlier',
  workspaceId,
  condition,
  thenStep: null,
  state: 'waiting',
  expiresAt: '2027-12-15T09:00:00.000Z',
  createdAt: workDayAt({ day: 15 }),
});

export const workWatches: WorldBuilder = ({ fx, commandId }) => {
  if (commandId !== 'watch.create' && commandId !== 'watch.stop') {
    return null;
  }
  const github = fx.state.sessionGithub?.[fx.s2.id];
  if (github === undefined || github.pr === null) {
    return null;
  }
  const sessionGithub = {
    ...fx.state.sessionGithub,
    [fx.s2.id]: { ...github, pr: { ...github.pr, checks: 'pending' as const } },
  };
  if (commandId === 'watch.create') {
    return workCaseWorld({ state: { sessionGithub, voiceWatches: {} } });
  }
  const workspaceId = fx.workspace.id;
  const checks = watchOf({
    id: 'watch-checks',
    workspaceId,
    condition: {
      kind: 'checksPassed',
      ref: { kind: 'pullRequest', id: 'northwind/payments-api#318', label: '#318' },
      expectedSha: null,
    },
  });
  const session = watchOf({
    id: 'watch-session',
    workspaceId,
    condition: {
      kind: 'sessionNeedsYou',
      ref: { kind: 'session', id: fx.s1.id, label: fx.s1.goal },
      expectedSha: null,
    },
  });
  return workCaseWorld({
    state: { sessionGithub, voiceWatches: { [checks.id]: checks, [session.id]: session } },
  });
};
