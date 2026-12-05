type Point = readonly [number, number];

type Params = {
  readonly points: ReadonlyArray<Point>;
};

type CrossParams = {
  readonly o: Point;
  readonly a: Point;
  readonly b: Point;
};

const cross = ({ o, a, b }: CrossParams) =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

export const convexHull = ({ points }: Params): ReadonlyArray<Point> => {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) {
    return sorted;
  }
  const lower: Point[] = [];
  sorted.forEach((point) => {
    while (
      lower.length >= 2 &&
      cross({ o: lower[lower.length - 2], a: lower[lower.length - 1], b: point }) <= 0
    ) {
      lower.pop();
    }
    lower.push(point);
  });
  const upper: Point[] = [];
  [...sorted].reverse().forEach((point) => {
    while (
      upper.length >= 2 &&
      cross({ o: upper[upper.length - 2], a: upper[upper.length - 1], b: point }) <= 0
    ) {
      upper.pop();
    }
    upper.push(point);
  });
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
};
