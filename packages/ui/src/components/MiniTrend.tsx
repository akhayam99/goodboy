type Props = {
  readonly values: ReadonlyArray<number>;
  readonly ariaLabel: string;
};

const WIDTH = 100;
const HEIGHT = 24;
const TOP = 2;

export const MiniTrend = ({ values, ariaLabel }: Props) => {
  if (values.length < 2) {
    return <span role="img" aria-label={ariaLabel} className="block h-6 w-full" />;
  }
  const maximum = Math.max(...values, 1);
  const step = WIDTH / (values.length - 1);
  const points = values
    .map((value, index) => {
      const y = HEIGHT - (value / maximum) * (HEIGHT - TOP);
      return `${(index * step).toFixed(2)},${y.toFixed(2)}`;
    })
    .join(' ');

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className="block h-6 w-full"
    >
      <polyline
        points={points}
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
};
