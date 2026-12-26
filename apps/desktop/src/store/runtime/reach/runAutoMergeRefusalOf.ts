import { brandId, type MountId } from '@goodboy/types';
import { capabilityReasonOf } from '../../../features/branch/pullRequestCapabilityReason';
import type { AppStore } from '../../store';
import { requestHostOf } from '../../slices/review-source/requestHostOf';
import type { AutoMergeRefusalParams } from '../auto/ports';

type Params = {
  readonly getState: () => AppStore;
};

export const runAutoMergeRefusalOf =
  ({ getState }: Params) =>
  ({ sessionId, mountId }: AutoMergeRefusalParams): string | null =>
    capabilityReasonOf({
      kind: requestHostOf({
        state: getState(),
        sessionId,
        mountId: brandId<MountId>({ value: mountId }),
      }),
      capability: 'canMergeWhenGreen',
    });
