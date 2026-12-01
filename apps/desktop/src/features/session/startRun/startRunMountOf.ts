import { brandId, type MountId } from '@goodboy/types';

type Params = {
  readonly event: Event;
};

export const startRunMountOf = ({ event }: Params): MountId | null => {
  if (!(event instanceof CustomEvent)) {
    return null;
  }
  const detail: unknown = event.detail;
  if (typeof detail !== 'object' || detail === null || !('mountId' in detail)) {
    return null;
  }
  const { mountId } = detail;
  return typeof mountId === 'string' && mountId !== ''
    ? brandId<MountId>({ value: mountId })
    : null;
};
