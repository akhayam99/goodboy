import type { LinkedRemote } from '@goodboy/types';
import type { LookedAt } from '../../../../shared/lib/folderPublish/publishPlan';
import type { PublishStep } from './publishTypes';

export type PublishProgress = {
  step: PublishStep;
  remoteUrl: string | null;
  commit: string | null;
  lookedAt: ReadonlyArray<LookedAt>;
  link: LinkedRemote | null;
  isUp: boolean;
};
