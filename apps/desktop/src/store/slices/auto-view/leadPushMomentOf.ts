import { publishOfRequest, publishOfResult } from '@goodboy/core/auto';
import { readInterruptedPush } from '@goodboy/core/auto/publish';
import type { AutoDelegation } from '@goodboy/db';
import { knownLaunchStartMs } from '../../../shared/lib/knownLaunchStartMs';
import type { AutoTreeView } from './state';

export type LeadPushMoment = 'working' | 'waiting' | 'pushing';

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly mountId: string;
};

type DelegationParams = {
  readonly delegation: AutoDelegation;
};

const WRITING_STATES: ReadonlySet<AutoDelegation['state']> = new Set<AutoDelegation['state']>([
  'starting',
  'running',
  'paused',
]);

const MOMENT_RANK: Readonly<Record<LeadPushMoment, number>> = {
  working: 1,
  waiting: 2,
  pushing: 3,
};

const momentOfDelegation = ({ delegation }: DelegationParams): LeadPushMoment | null => {
  if (delegation.state !== 'settled') {
    const isWriting =
      WRITING_STATES.has(delegation.state) &&
      publishOfRequest({ request: delegation.request }) !== null;
    return isWriting ? 'working' : null;
  }
  const stored = publishOfResult({ result: delegation.result });
  if (stored === null) {
    return null;
  }
  const publish = readInterruptedPush({ publish: stored, launchStartMs: knownLaunchStartMs() });
  if (publish.state === 'pushing') {
    return 'pushing';
  }
  return publish.state === 'awaiting_confirm' ? 'waiting' : null;
};

export const leadPushMomentOf = ({ views, mountId }: Params): LeadPushMoment | null => {
  let strongest: LeadPushMoment | null = null;
  for (const view of views) {
    if (view.tree.phase === 'stopping' || view.tree.phase === 'stopped') {
      continue;
    }
    for (const delegation of view.delegations) {
      if (delegation.target['mountId'] !== mountId) {
        continue;
      }
      const moment = momentOfDelegation({ delegation });
      if (moment !== null && (strongest === null || MOMENT_RANK[moment] > MOMENT_RANK[strongest])) {
        strongest = moment;
      }
    }
  }
  return strongest;
};
