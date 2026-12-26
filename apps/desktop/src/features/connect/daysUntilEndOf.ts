type Params = {
  readonly endsAt: string;
  readonly nowMs: number;
};

const DAY_LENGTH = 10;
const DAY_MS = 86_400_000;
const NOON_MS = DAY_MS / 2;

export const daysUntilEndOf = ({ endsAt, nowMs }: Params): number => {
  const end = Date.parse(`${endsAt.slice(0, DAY_LENGTH)}T12:00:00Z`);
  const now = new Date(nowMs);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) + NOON_MS;
  return Math.round((end - today) / DAY_MS);
};
