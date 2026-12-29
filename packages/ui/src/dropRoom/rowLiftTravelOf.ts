import type { DragPointValue } from './createDragPoint';
import type { RowLiftSource } from './rowLiftOf';

type Params = {
  readonly source: RowLiftSource;
  readonly point: DragPointValue;
};

export const rowLiftTravelOf = ({ source, point }: Params): DragPointValue => ({
  x: Math.max(source.rect.x, point.x - source.grab.x),
  y: point.y - source.grab.y,
});
