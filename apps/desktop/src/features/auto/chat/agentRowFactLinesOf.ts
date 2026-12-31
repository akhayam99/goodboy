import { pullRequestOfResult } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { isRecord } from '@goodboy/types/helpers';
import { delegationResultOf } from './delegationResultOf';
import { publishRowsOf } from './publishRowsOf';

type Params = {
  readonly delegation: AutoDelegation;
};

const isPushedOf = ({ delegation }: Params): boolean => {
  const { result } = delegation;
  const verified = isRecord(result) && isRecord(result['verified']) ? result['verified'] : null;
  const publish = verified?.['publish'];
  return isRecord(publish) && publish['state'] === 'pushed';
};

export const agentRowFactLinesOf = ({ delegation }: Params): ReadonlyArray<string> => {
  const changesText = delegationResultOf({ result: delegation.result })?.changesText ?? null;
  if (changesText !== null) {
    return [changesText];
  }
  const pullRequest = pullRequestOfResult({ result: delegation.result });
  if (pullRequest?.state === 'opened' && pullRequest.number !== null) {
    return [`Opened #${pullRequest.number}`];
  }
  const hasOwnLine = publishRowsOf({ delegations: [delegation] }).length > 0;
  return isPushedOf({ delegation }) && !hasOwnLine ? ['Pushed'] : [];
};
