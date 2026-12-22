import type { MountId } from '@goodboy/types';

export type PrWriteOptions = {
  readonly mountId?: MountId;
  readonly hasFailureSurface?: () => boolean;
  readonly isByLead?: boolean;
};

export const noFailureSurface = (): boolean => false;
