import { createTargetChannel } from '../../../shared/lib/createTargetChannel';
import type { StudioTarget } from './studioTarget';
import { studioTargetOf } from './studioTargetOf';

export const studioTargetChannel = createTargetChannel<StudioTarget>({
  name: 'goodboy:studio-target',
  targetOf: studioTargetOf,
});
