import { formatDate } from '../../shared/utils/time/formatDate';
import { formatDateTime } from '../../shared/utils/time/formatDateTime';

type Item = {
  readonly credentialId: string;
  readonly site: string;
  readonly name: string;
  readonly createdMs: number;
};

type Label = {
  readonly owner: string;
  readonly made: string;
};

type Params = {
  readonly items: ReadonlyArray<Item>;
};

type CountParams = {
  readonly keys: ReadonlyArray<string>;
};

const countsOf = ({ keys }: CountParams): ReadonlyMap<string, number> => {
  const counts = new Map<string, number>();
  for (const key of keys) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
};

export const passkeyLabels = ({ items }: Params): ReadonlyMap<string, Label> => {
  const named = items.map((item) => {
    const owner = item.name === '' ? item.site : item.name;
    const day = formatDate({ at: item.createdMs });
    const ownerKey = `${item.site}\n${owner}`;
    return { item, owner, day, ownerKey, dayKey: `${ownerKey}\n${day}` };
  });
  const owners = countsOf({ keys: named.map((entry) => entry.ownerKey) });
  const days = countsOf({ keys: named.map((entry) => entry.dayKey) });
  return new Map(
    named.map(({ item, owner, day, ownerKey, dayKey }) => {
      const isOnlyOwner = (owners.get(ownerKey) ?? 0) < 2;
      const isOnlyThatDay = (days.get(dayKey) ?? 0) < 2;
      const made = isOnlyThatDay ? day : formatDateTime({ at: item.createdMs, hasYear: true });
      return [item.credentialId, { owner: isOnlyOwner ? owner : `${owner}, made ${made}`, made }];
    }),
  );
};
