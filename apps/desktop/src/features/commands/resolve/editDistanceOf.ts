type Params = {
  readonly a: string;
  readonly b: string;
  readonly max: number;
};

export const editDistanceOf = ({ a, b, max }: Params): number => {
  if (Math.abs(a.length - b.length) > max) {
    return max + 1;
  }
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(
        (previous[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
      row.push(value);
      best = Math.min(best, value);
    }
    if (best > max) {
      return max + 1;
    }
    previous = row;
  }
  return Math.min(previous[b.length] ?? max + 1, max + 1);
};
