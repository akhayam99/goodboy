import type { DockMoveTarget } from '@goodboy/ui';
import { moveDockOrStage } from '../../../../features/session/toolPlaces/moveDockOrStage';

type Params = {
  readonly toolKey: string;
  readonly target: DockMoveTarget | null;
};

export const dropStageGuest = async ({ toolKey, target }: Params): Promise<boolean> =>
  target === null ? false : moveDockOrStage({ key: toolKey, unit: 'panel', target });
