import type { KnownMacMail } from '@goodboy/db';
import { brandId, type MailAccount, type MailAccountId, type MailMacAccount } from '@goodboy/types';

type Params = {
  readonly found: ReadonlyArray<MailMacAccount>;
  readonly saved: ReadonlyArray<MailAccount>;
  readonly now: number;
};

type MacMailPlan = {
  readonly accounts: ReadonlyArray<MailAccount>;
  readonly known: ReadonlyArray<KnownMacMail>;
};

type OwnersParams = Omit<Params, 'now'>;

const ownersOf = ({ found, saved }: OwnersParams): ReadonlyMap<string, MailAccount> => {
  const owners = new Map<string, MailAccount>();
  for (const { macId } of found) {
    const owner = saved.find((account) => account.source === 'mac' && account.macId === macId);
    if (owner !== undefined) {
      owners.set(macId, owner);
    }
  }
  const claimed = new Set([...owners.values()].map((account) => account.id));
  for (const { macId, address } of found) {
    if (owners.has(macId)) {
      continue;
    }
    const owner = saved.find(
      (account) =>
        !claimed.has(account.id) && account.address.toLowerCase() === address.toLowerCase(),
    );
    if (owner !== undefined) {
      owners.set(macId, owner);
      claimed.add(owner.id);
    }
  }
  return owners;
};

export const macMailPlanOf = ({ found, saved, now }: Params): MacMailPlan => {
  const owners = ownersOf({ found, saved });
  const known = found.flatMap(({ macId, address, host }): ReadonlyArray<KnownMacMail> => {
    const owner = owners.get(macId);
    if (owner === undefined) {
      return [];
    }
    const isTaken = saved.some(
      (account) =>
        account.id !== owner.id && account.address.toLowerCase() === address.toLowerCase(),
    );
    return [{ accountId: owner.id, macId, address: isTaken ? owner.address : address, host }];
  });
  const addressAfter = new Map(known.map(({ accountId, address }) => [accountId, address]));
  const taken = new Set(
    saved.map((account) =>
      (account.source === 'mac'
        ? (addressAfter.get(account.id) ?? account.address)
        : account.address
      ).toLowerCase(),
    ),
  );
  const accounts: Array<MailAccount> = [];
  for (const { macId, address, host } of found) {
    const key = address.toLowerCase();
    if (owners.has(macId) || taken.has(key)) {
      continue;
    }
    taken.add(key);
    accounts.push({
      id: brandId<MailAccountId>({ value: crypto.randomUUID().replaceAll('-', '') }),
      address,
      host,
      port: 0,
      source: 'mac',
      macId,
      createdAt: now + accounts.length,
    });
  }
  return { accounts, known };
};
