import type { PaneMark } from './paneMarksOf';

export type PaneMarkDirection = 'left' | 'right' | 'up' | 'down' | 'next' | 'previous';

type PointParams = {
  readonly x: number;
  readonly y: number;
};

type Params = {
  readonly marks: ReadonlyArray<PaneMark>;
  readonly fromId: string | null;
  readonly origin: PointParams;
  readonly direction: PaneMarkDirection;
};

type MarkParams = {
  readonly mark: PaneMark;
};

type AxisParams = {
  readonly dx: number;
  readonly dy: number;
};

const PERPENDICULAR_WEIGHT = 2;
const AHEAD_PX = 0.5;

const centreOf = ({ mark }: MarkParams): PointParams => {
  const rect = mark.bar ?? mark.zone.rect;
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
};

const AXES = {
  left: ({ dx, dy }: AxisParams) => ({ along: -dx, across: dy }),
  right: ({ dx, dy }: AxisParams) => ({ along: dx, across: dy }),
  up: ({ dx, dy }: AxisParams) => ({ along: -dy, across: dx }),
  down: ({ dx, dy }: AxisParams) => ({ along: dy, across: dx }),
} as const;

export const paneMarkStepOf = ({ marks, fromId, origin, direction }: Params): string | null => {
  if (marks.length === 0) {
    return null;
  }
  const at = marks.findIndex((mark) => mark.id === fromId);
  const current = at < 0 ? undefined : marks[at];
  if (direction === 'next' || direction === 'previous') {
    if (current === undefined) {
      return (direction === 'next' ? marks[0] : marks[marks.length - 1])?.id ?? null;
    }
    const step = direction === 'next' ? 1 : -1;
    return marks[(at + step + marks.length) % marks.length]?.id ?? null;
  }
  const from = current === undefined ? origin : centreOf({ mark: current });
  const scored = marks.flatMap((mark) => {
    if (mark.id === fromId) {
      return [];
    }
    const point = centreOf({ mark });
    const { along, across } = AXES[direction]({ dx: point.x - from.x, dy: point.y - from.y });
    return along > AHEAD_PX
      ? [{ id: mark.id, score: along + PERPENDICULAR_WEIGHT * Math.abs(across) }]
      : [];
  });
  return scored.sort((first, second) => first.score - second.score)[0]?.id ?? null;
};
