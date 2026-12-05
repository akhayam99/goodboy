import { brandId, type MountId } from '@goodboy/types';
import { capabilityReasonOf } from '../../../features/branch/pullRequestCapabilityReason';
import type { AppStore } from '../../store';
import { pullRequestPortFor } from '../../slices/review-source/pullRequestPortFor';
import { requestHostOf } from '../../slices/review-source/requestHostOf';
import type { TurnOnAutoMergeOutcome, TurnOnAutoMergeParams } from '../auto/ports';

const NO_PORT = 'Goodboy could not reach the host of this pull request.';

type Params = {
  readonly getState: () => AppStore;
};

export const turnOnRunAutoMerge =
  ({ getState }: Params) =>
  async ({
    sessionId,
    mountId: rawMountId,
    number,
    method,
    sha,
  }: TurnOnAutoMergeParams): Promise<TurnOnAutoMergeOutcome> => {
    const mountId = brandId<MountId>({ value: rawMountId });
    const host = requestHostOf({ state: getState(), sessionId, mountId });
    const reason = capabilityReasonOf({ kind: host, capability: 'canMergeWhenGreen' });
    if (reason !== null) {
      return { kind: 'off', message: reason };
    }
    const port = pullRequestPortFor({ get: getState, sessionId, mountId, prNumber: number, host });
    if (port?.mergeWhenGreen === undefined) {
      return { kind: 'off', message: NO_PORT };
    }
    await port.mergeWhenGreen({ method, expectedHeadSha: sha });
    return { kind: 'on' };
  };
