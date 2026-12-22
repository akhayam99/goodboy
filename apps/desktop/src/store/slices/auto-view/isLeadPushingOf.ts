import { publishOfRequest, publishOfResult } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from './state';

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

const isPublishOpenOf = ({ delegation }: DelegationParams): boolean => {
  if (delegation.state !== 'settled') {
    return (
      WRITING_STATES.has(delegation.state) &&
      publishOfRequest({ request: delegation.request }) !== null
    );
  }
  const publish = publishOfResult({ result: delegation.result });
  return publish !== null && (publish.state === 'pushing' || publish.state === 'awaiting_confirm');
};

type TargetParams = DelegationParams & {
  readonly mountId: string;
};

const isTargetOf = ({ delegation, mountId }: TargetParams): boolean =>
  delegation.target['mountId'] === mountId;

export const isLeadPushingOf = ({ views, mountId }: Params): boolean =>
  views.some(
    (view) =>
      view.tree.phase !== 'stopping' &&
      view.tree.phase !== 'stopped' &&
      view.delegations.some(
        (delegation) => isTargetOf({ delegation, mountId }) && isPublishOpenOf({ delegation }),
      ),
  );
