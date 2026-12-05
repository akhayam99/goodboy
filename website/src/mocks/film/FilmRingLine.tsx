import type { FilmLayout } from './FilmLayout';

type Props = {
  readonly layout: FilmLayout;
  readonly radius: number;
  readonly count: number;
  readonly start: number;
  readonly gap: number;
};

type PointParams = {
  readonly radius: number;
  readonly degrees: number;
};

const toPoint = ({ radius, degrees }: PointParams) => {
  const radians = (degrees * Math.PI) / 180;
  return [radius + radius * Math.cos(radians), radius + radius * Math.sin(radians)] as const;
};

export const FilmRingLine = ({ layout, radius, count, start, gap }: Props) => {
  const step = 360 / count;
  const spread = (gap / radius) * (180 / Math.PI);
  const arcs = Array.from({ length: count }, (_, index) => {
    const from = start + index * step + spread;
    const to = start + (index + 1) * step - spread;
    const [x1, y1] = toPoint({ radius, degrees: from });
    const [x2, y2] = toPoint({ radius, degrees: to });
    return { key: index, d: `M${x1} ${y1}A${radius} ${radius} 0 0 1 ${x2} ${y2}`, x1, y1, x2, y2 };
  });
  const size = radius * 2;
  return (
    <svg
      className="fmRingLine"
      data-layout={layout}
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      aria-hidden="true"
    >
      {arcs.map((arc) => (
        <g key={arc.key}>
          <path d={arc.d} />
          <circle cx={arc.x1} cy={arc.y1} r={2} />
          <circle cx={arc.x2} cy={arc.y2} r={2} />
        </g>
      ))}
    </svg>
  );
};
