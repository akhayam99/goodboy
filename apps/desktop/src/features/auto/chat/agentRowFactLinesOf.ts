import { pullRequestOfResult } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { isRecord } from '@goodboy/types/helpers';
import { displayPlacesOf } from '../displayPlacesOf';
import { displayTextOf } from '../displayTextOf';
import type { AgentRowState } from './agentRowStateOf';

type Params = {
  readonly delegation: Pick<AutoDelegation, 'target' | 'result'>;
  readonly state: AgentRowState;
};

type VerifiedParams = {
  readonly result: unknown;
};

const verifiedOf = ({ result }: VerifiedParams): Record<string, unknown> | null =>
  isRecord(result) && isRecord(result['verified']) ? result['verified'] : null;

type FilesParams = {
  readonly verified: Record<string, unknown>;
};

const changedFilesOf = ({ verified }: FilesParams): number => {
  const totals = verified['changedTotals'];
  if (isRecord(totals) && typeof totals['files'] === 'number') {
    return totals['files'];
  }
  const files = verified['changedFiles'];
  return Array.isArray(files) ? files.length : 0;
};

const NOT_STARTED: ReadonlySet<AgentRowState> = new Set(['queued']);

export const agentRowFactLinesOf = ({ delegation, state }: Params): ReadonlyArray<string> => {
  if (NOT_STARTED.has(state)) {
    return [];
  }
  const mount = delegation.target['mountName'];
  const shownMount =
    typeof mount === 'string'
      ? displayTextOf({ text: mount, places: displayPlacesOf({ delegations: [delegation] }) })
      : '';
  const started = shownMount === '' ? [] : [`Started on ${shownMount}`];
  const verified = verifiedOf({ result: delegation.result });
  if (verified === null) {
    return started;
  }
  const checksRun = verified['checksRun'];
  const files = changedFilesOf({ verified });
  const isCommitted = isRecord(checksRun) && typeof checksRun['commit'] === 'string' && files > 0;
  const publish = verified['publish'];
  const isPushed = isRecord(publish) && publish['state'] === 'pushed';
  const pullRequest = pullRequestOfResult({ result: delegation.result });
  const opened =
    pullRequest?.state === 'opened' && pullRequest.number !== null
      ? [`Opened pull request #${pullRequest.number}`]
      : [];
  return [
    ...started,
    ...(isCommitted ? [`Committed ${files} ${files === 1 ? 'file' : 'files'}`] : []),
    ...(isPushed ? ['Pushed the branch'] : []),
    ...opened,
  ];
};
