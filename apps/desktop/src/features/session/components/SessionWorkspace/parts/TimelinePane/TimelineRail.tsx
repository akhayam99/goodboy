import { TERMINAL_DIM } from '@goodboy/ui';
import { runIdentityStroke } from '../../../../timeline/runIdentity';
import {
  RAIL_EDGE_BLEED,
  railColumnX,
  type RailRow,
  type RailSegment,
} from '../../../../../workTreeModel/railGeometry';

type Props = {
  readonly rail: RailRow;
  readonly width: number;
};

const RAIL_STROKE = 1;
const DASH_PATTERN = '3 3';

const dashArrayOf = ({ dash }: { readonly dash: RailSegment['dash'] }): string | undefined =>
  dash === 'dashed' ? DASH_PATTERN : undefined;

const strokeOf = ({ identityIndex }: { readonly identityIndex: number | null }): string =>
  identityIndex == null ? 'var(--color-border-soft)' : runIdentityStroke({ index: identityIndex });

const dimOf = ({ isMuted }: { readonly isMuted: boolean }): string | undefined =>
  isMuted ? TERMINAL_DIM : undefined;

const segmentKey = ({ segment }: { readonly segment: RailSegment }): string =>
  `${segment.column}:${segment.fromY}:${segment.toY}:${segment.dash}`;

type BleedParams = {
  readonly segment: RailSegment;
  readonly height: number;
};

const bleedSegmentEnds = ({ segment, height }: BleedParams) => {
  if (segment.dash !== 'solid') {
    return { y1: segment.fromY, y2: segment.toY };
  }
  return {
    y1: segment.fromY <= 0 ? -RAIL_EDGE_BLEED : segment.fromY,
    y2: segment.toY >= height ? height + RAIL_EDGE_BLEED : segment.toY,
  };
};

export const TimelineRail = ({ rail, width }: Props) => {
  return (
    <>
      <svg
        width={width}
        height={rail.height}
        viewBox={`0 0 ${width} ${rail.height}`}
        className="absolute inset-0 overflow-visible"
        aria-hidden
      >
        {rail.segments.map((segment) => (
          <line
            key={segmentKey({ segment })}
            data-testid="timeline-rail-segment"
            className={dimOf({ isMuted: segment.isMuted })}
            x1={railColumnX({ column: segment.column })}
            x2={railColumnX({ column: segment.column })}
            {...bleedSegmentEnds({ segment, height: rail.height })}
            stroke={strokeOf({ identityIndex: segment.identityIndex })}
            strokeWidth={RAIL_STROKE}
            strokeDasharray={dashArrayOf({ dash: segment.dash })}
            strokeLinecap="butt"
          />
        ))}
        {rail.joins.map((join) => (
          <path
            key={`${join.kind}:${join.laneColumn}:${join.anchorY}`}
            className={dimOf({ isMuted: join.isMuted })}
            d={join.path}
            fill="none"
            stroke={strokeOf({ identityIndex: join.identityIndex })}
            strokeWidth={RAIL_STROKE}
            strokeDasharray={dashArrayOf({ dash: join.dash })}
            strokeLinecap="butt"
            strokeLinejoin="round"
          />
        ))}
      </svg>
    </>
  );
};
