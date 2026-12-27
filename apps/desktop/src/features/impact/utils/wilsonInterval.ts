const Z_95 = 1.96;

type Params = {
  readonly part: number;
  readonly whole: number;
};

type Interval = Readonly<{
  low: number;
  high: number;
}>;

export const wilsonInterval = ({ part, whole }: Params): Interval | null => {
  if (whole <= 0) {
    return null;
  }
  const share = part / whole;
  const zSquared = Z_95 * Z_95;
  const scale = 1 + zSquared / whole;
  const center = (share + zSquared / (2 * whole)) / scale;
  const half =
    (Z_95 * Math.sqrt((share * (1 - share)) / whole + zSquared / (4 * whole * whole))) / scale;
  return { low: Math.max(0, center - half), high: Math.min(1, center + half) };
};
