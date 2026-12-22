import type { PaneRect } from '@goodboy/ui';
import type { PinDropTarget } from './pinDropTarget';

type Params = {
  readonly targets: ReadonlyArray<PinDropTarget>;
  readonly x: number;
  readonly y: number;
};

type InsideParams = {
  readonly rect: PaneRect;
  readonly x: number;
  readonly y: number;
};

const containsPoint = ({ rect, x, y }: InsideParams): boolean =>
  x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;

export const pinTargetAt = ({ targets, x, y }: Params): PinDropTarget | null =>
  targets.find((target) => containsPoint({ rect: target.hit, x, y })) ?? null;
