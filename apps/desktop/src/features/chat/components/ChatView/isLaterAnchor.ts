type Params = {
  readonly anchorKey: string;
  readonly seen: string | null;
  readonly openedAtMs: number;
};

export const isLaterAnchor = ({ anchorKey, seen, openedAtMs }: Params): boolean => {
  const sentAtMs = Date.parse(anchorKey);
  const floorMs = seen === null ? openedAtMs : Date.parse(seen);
  return Number.isFinite(sentAtMs) && Number.isFinite(floorMs) && sentAtMs > floorMs;
};
