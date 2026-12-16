import type { SpinePath } from './spineGeometryOf';
import { SPINE_GUTTER_PX, SPINE_STROKE_PX } from './spineLayout';
import type { SpineLaneTone } from './spineTypes';

export type SpineLanesProps = {
  readonly paths: ReadonlyArray<SpinePath>;
  readonly height: number;
};

type StrokeParams = {
  readonly path: SpinePath;
};

const TONE_STROKES: Readonly<Record<SpineLaneTone, string>> = {
  lead: 'stroke-agent-lead/75',
  build: 'stroke-agent-build/75',
  check: 'stroke-agent-check/75',
  explore: 'stroke-agent-explore/75',
  write: 'stroke-agent-write/75',
};

const laneStrokeOf = ({ path }: StrokeParams): string => {
  if (path.kind === 'trunk') {
    return 'stroke-border-strong';
  }
  if (path.isLive) {
    return 'stroke-info';
  }
  return path.tone === null ? 'stroke-faint-foreground' : TONE_STROKES[path.tone];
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
        data-spine-tone={path.tone ?? undefined}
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
