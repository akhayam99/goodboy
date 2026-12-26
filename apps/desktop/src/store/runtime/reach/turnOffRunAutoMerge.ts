import { brandId, type MountId } from '@goodboy/types';
import type { AppStore } from '../../store';
import { pullRequestPortFor } from '../../slices/review-source/pullRequestPortFor';
import { requestHostOf } from '../../slices/review-source/requestHostOf';
import type { TurnOffAutoMergeOutcome, TurnOffAutoMergeParams } from '../auto/ports';

const NO_PORT = 'Goodboy could not reach the host of this pull request.';

type Params = {
  readonly getState: () => AppStore;
};

export const turnOffRunAutoMerge =
  ({ getState }: Params) =>
  async ({
    sessionId,
    mountId: rawMountId,
    number,
  }: TurnOffAutoMergeParams): Promise<TurnOffAutoMergeOutcome> => {
    const mountId = brandId<MountId>({ value: rawMountId });
    const host = requestHostOf({ state: getState(), sessionId, mountId });
    const port = pullRequestPortFor({ get: getState, sessionId, mountId, prNumber: number, host });
    if (port?.cancelAutoMerge === undefined || port.readIsAutoMerge === undefined) {
      throw new Error(NO_PORT);
    }
    if (!(await port.readIsAutoMerge())) {
      return 'was_off';
    }
    await port.cancelAutoMerge();
    return 'cancelled';
  };
