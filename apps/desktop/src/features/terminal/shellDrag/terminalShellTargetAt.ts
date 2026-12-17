import type { PaneRect } from '@goodboy/ui';
import type { TerminalShellDropTarget } from './terminalShellDropTarget';

type Params = {
  readonly targets: ReadonlyArray<TerminalShellDropTarget>;
  readonly x: number;
  readonly y: number;
  readonly isTorn: boolean;
};

type InsideParams = {
  readonly rect: PaneRect;
  readonly x: number;
  readonly y: number;
};

const containsPoint = ({ rect, x, y }: InsideParams): boolean =>
  x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;

export const terminalShellTargetAt = ({
  targets,
  x,
  y,
  isTorn,
}: Params): TerminalShellDropTarget | null => {
  const strip = targets
    .flatMap((target) =>
      target.kind === 'strip' && containsPoint({ rect: target.hit, x, y }) ? [target] : [],
    )
    .sort((a, b) => Math.abs(a.line.x - x) - Math.abs(b.line.x - x))[0];
  if (strip !== undefined) {
    return strip;
  }
  if (!isTorn) {
    return null;
  }
  return (
    targets.find((target) => target.kind === 'edge' && containsPoint({ rect: target.hit, x, y })) ??
    null
  );
};
