import type { LinkedRemote } from '@goodboy/types';
import type { PublishStep } from './publishTypes';

export type PublishProgress = {
  step: PublishStep;
  remoteUrl: string | null;
  commit: string | null;
  link: LinkedRemote | null;
  isUp: boolean;
};
