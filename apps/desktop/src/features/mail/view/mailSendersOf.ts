import { isCompanySender } from '../rules/isCompanySender';
import { isBlankMailName } from './isBlankMailName';
import type { MailKnownSender, MailViewRow } from './mailViewTypes';

type Params = { readonly rows: ReadonlyArray<MailViewRow> };

type Seen = {
  readonly names: ReadonlyMap<string, number>;
  readonly isPerson: boolean;
};

type BestParams = { readonly names: ReadonlyMap<string, number> };

const bestNameOf = ({ names }: BestParams): string => {
  const most = Math.max(...names.values());
  const [first = ''] = [...names]
    .filter(([, count]) => count === most)
    .map(([name]) => name)
    .sort((left, right) =>
      left.length === right.length ? left.localeCompare(right) : left.length - right.length,
    );
  return first;
};

export const mailSendersOf = ({ rows }: Params): ReadonlyMap<string, MailKnownSender> => {
  const seen = new Map<string, Seen>();
  for (const { kind, mails } of rows) {
    if (kind === 'code') {
      continue;
    }
    for (const { box, from, isReported, isVerified } of mails) {
      if (box !== 'inbox') {
        continue;
      }
      const address = from.address.toLowerCase();
      const known = seen.get(address) ?? { names: new Map<string, number>(), isPerson: false };
      const isRefuted = isReported && !isVerified;
      const names = new Map(known.names);
      if (!isRefuted && !isBlankMailName({ name: from.name })) {
        names.set(from.name.trim(), (names.get(from.name.trim()) ?? 0) + 1);
      }
      const isPerson = known.isPerson || (kind === 'person' && !isCompanySender({ from }));
      seen.set(address, { names, isPerson });
    }
  }
  return new Map(
    [...seen].map(([address, { names, isPerson }]) => [
      address,
      { name: bestNameOf({ names }), isPerson },
    ]),
  );
};
