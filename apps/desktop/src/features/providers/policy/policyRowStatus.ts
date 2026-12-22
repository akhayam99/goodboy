import { formatLimitReset } from '../limits/formatLimitReset';
import type { PolicyRow } from './policyRows';

export type PolicyRowStatus = Readonly<{
  text: string;
  limit: string | null;
  usage: string | null;
}>;

type Params = {
  readonly row: PolicyRow;
  readonly rows: ReadonlyArray<PolicyRow>;
  readonly nowMs: number;
};

const PLACE_WORDS = [
  'Default for new work',
  'Second',
  'Third',
  'Fourth',
  'Fifth',
  'Sixth',
  'Seventh',
  'Eighth',
  'Ninth',
  'Tenth',
] as const;

const placeText = ({ row, rows }: Pick<Params, 'row' | 'rows'>): string => {
  if (row.isDefault) {
    return PLACE_WORDS[0];
  }
  const place = rows
    .filter((candidate) => candidate.state === 'on' && !candidate.isNew)
    .indexOf(row);
  return PLACE_WORDS[place] ?? `Number ${place + 1}`;
};

const baseText = ({ row, rows }: Pick<Params, 'row' | 'rows'>): string => {
  if (row.isNew) {
    return 'Connected just now. Not used until you turn it on.';
  }
  if (row.state === 'off') {
    return 'Never used';
  }
  if (row.state === 'backup') {
    return 'Takes over when none of your On providers can run the work';
  }
  return placeText({ row, rows });
};

const limitText = ({ row, nowMs }: Pick<Params, 'row' | 'nowMs'>): string | null => {
  if (row.isNew || row.state === 'off' || !row.isAtLimit) {
    return null;
  }
  if (row.keepAfterLimit) {
    return 'At limit, keeps going';
  }
  const until =
    row.limitResetsAt === null ? '' : formatLimitReset({ iso: row.limitResetsAt, nowMs });
  return until === '' ? 'At limit' : `At limit until ${until}`;
};

export const policyRowStatus = ({ row, rows, nowMs }: Params): PolicyRowStatus => ({
  text: baseText({ row, rows }),
  limit: limitText({ row, nowMs }),
  usage: row.isNew || row.state === 'off' ? null : row.usage,
});
