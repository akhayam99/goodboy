import type { SpinePath } from './spineGeometryOf';
import { SPINE_GUTTER_PX, SPINE_STROKE_PX } from './spineLayout';

export type SpineLanesProps = {
  readonly paths: ReadonlyArray<SpinePath>;
  readonly height: number;
};

type StrokeParams = {
  readonly path: SpinePath;
};

const laneStrokeOf = ({ path }: StrokeParams): string => {
  if (path.kind === 'trunk') {
    return 'stroke-border-strong';
  }
  return path.isLive ? 'stroke-info' : 'stroke-faint-foreground';
};

export const SpineLanes = ({ paths, height }: SpineLanesProps) => (
  <svg
    aria-hidden
    data-spine-lanes=""
    width={SPINE_GUTTER_PX}
    height={height}
    className="pointer-events-none absolute left-0 top-0 overflow-visible"
  >
    {paths.map((path) => (
      <path
        key={path.key}
        data-spine-path={path.kind}
        data-spine-merged={path.isMerged}
        data-spine-live={path.isLive}
        d={path.d}
        fill="none"
        strokeWidth={SPINE_STROKE_PX}
        strokeLinecap="round"
        strokeDasharray={path.isDashed ? '3 3' : undefined}
        className={laneStrokeOf({ path })}
      />
    ))}
  </svg>
);
