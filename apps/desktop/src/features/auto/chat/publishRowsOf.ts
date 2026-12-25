import { publishOfResult, type ResultPublish } from '@goodboy/core/auto';
import { publishFactsOf, readInterruptedPush } from '@goodboy/core/auto/publish';
import type { AutoDelegation } from '@goodboy/db';
import { knownLaunchStartMs } from '../../../shared/lib/knownLaunchStartMs';
import { delegationProjectOf } from './delegationProjectOf';
import { publishLineOf, type PublishLine } from './publishLineOf';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

export type PublishRow = Readonly<{
  delegationId: string;
  branch: string;
  project: string | null;
  isForce: boolean;
  facts: ReadonlyArray<string>;
  line: PublishLine;
}>;

type AskedParams = {
  readonly publish: ResultPublish;
};

const isForceAskedOf = ({ publish }: AskedParams): boolean =>
  publish.state === 'awaiting_confirm' ||
  publish.state === 'pushing' ||
  publish.state === 'declined' ||
  publish.isConfirmed ||
  publish.startedAt !== null ||
  (publish.state === 'failed' && publish.tries > 0);

const isHeldPushOf = ({ publish }: AskedParams): boolean =>
  publish.state === 'awaiting_confirm' || publish.state === 'declined' || publish.isConfirmed;

const isAskedOf = ({ publish }: AskedParams): boolean => {
  if (publish.mode === 'force') {
    return isForceAskedOf({ publish });
  }
  return publish.mode === 'push' && isHeldPushOf({ publish });
};

export const publishRowsOf = ({ delegations }: Params): ReadonlyArray<PublishRow> =>
  delegations.flatMap((delegation) => {
    if (delegation.state !== 'settled') {
      return [];
    }
    const stored = publishOfResult({ result: delegation.result });
    if (stored === null) {
      return [];
    }
    const publish = readInterruptedPush({ publish: stored, launchStartMs: knownLaunchStartMs() });
    if (!isAskedOf({ publish })) {
      return [];
    }
    return [
      {
        delegationId: delegation.id,
        branch: publish.branch ?? 'the branch',
        project: delegationProjectOf({ delegation }),
        isForce: publish.mode === 'force',
        facts: publishFactsOf({ publish }),
        line: publishLineOf({ publish }),
      },
    ];
  });
