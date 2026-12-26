type Props = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly title: string;
  readonly lines: readonly string[];
  readonly isActive: boolean;
  readonly tag?: string;
};

const PAD = 16;
const TITLE_Y = 27;
const FIRST_LINE_Y = 49;
const LINE_STEP = 20;

export const RunCard = ({ x, y, width, height, title, lines, isActive, tag }: Props) => (
  <g className="runCard" data-active={isActive ? '' : undefined}>
    <rect x={x} y={y} width={width} height={height} rx="12" />
    <text className="runCardTitle" x={x + PAD} y={y + TITLE_Y}>
      {title}
    </text>
    {lines.map((line, index) => (
      <text key={line} className="runCardLine" x={x + PAD} y={y + FIRST_LINE_Y + index * LINE_STEP}>
        {line}
      </text>
    ))}
    {tag === undefined ? null : (
      <text className="runCardTag" x={x + width - PAD} y={y + TITLE_Y} textAnchor="end">
        {tag}
      </text>
    )}
  </g>
);
