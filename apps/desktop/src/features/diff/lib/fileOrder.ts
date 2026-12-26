type StepParams = {
  readonly order: ReadonlyArray<string>;
  readonly from: string | null;
  readonly delta: 1 | -1;
  readonly accepts: (path: string) => boolean;
};

export const stepPath = ({ order, from, delta, accepts }: StepParams): string | null => {
  const start = from === null ? -1 : order.indexOf(from);
  if (start < 0 && delta === -1) {
    return order.find(accepts) ?? null;
  }
  for (let index = start + delta; index >= 0 && index < order.length; index += delta) {
    const path = order[index];
    if (path !== undefined && accepts(path)) {
      return path;
    }
  }
  return null;
};
