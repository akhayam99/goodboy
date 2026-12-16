type Props = {
  readonly part: number;
  readonly whole: number;
};

const CENTER = 8;
const RING_RADIUS = 6.25;
const WEDGE_RADIUS = 4.5;
const MIN_DEGREES = 45;
const MAX_DEGREES = 315;

type PointParams = {
  readonly degrees: number;
};

const pointOf = ({ degrees }: PointParams): string => {
  const radians = ((degrees - 90) * Math.PI) / 180;
  const x = CENTER + WEDGE_RADIUS * Math.cos(radians);
  const y = CENTER + WEDGE_RADIUS * Math.sin(radians);
  return `${x.toFixed(3)} ${y.toFixed(3)}`;
};

type WedgeParams = {
  readonly part: number;
  readonly whole: number;
};

const wedgeDegreesOf = ({ part, whole }: WedgeParams): number => {
  const degrees = whole > 0 ? (part / whole) * 360 : 0;
  return Math.min(Math.max(degrees, MIN_DEGREES), MAX_DEGREES);
};

export const ShareDisc = ({ part, whole }: Props) => {
  const degrees = wedgeDegreesOf({ part, whole });
  const isLarge = degrees > 180 ? 1 : 0;
  const wedge = `M ${CENTER} ${CENTER} L ${pointOf({ degrees: 0 })} A ${WEDGE_RADIUS} ${WEDGE_RADIUS} 0 ${isLarge} 1 ${pointOf({ degrees })} Z`;
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      data-share-disc=""
      data-share-degrees={Math.round(degrees)}
      className="size-3.5 text-merged"
    >
      <circle
        cx={CENTER}
        cy={CENTER}
        r={RING_RADIUS}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
      />
      <path d={wedge} fill="currentColor" />
    </svg>
  );
};
