import { describe, expect, it } from 'vitest';
import { brandId, type MountId } from '@goodboy/types';
import {
  setupOfferValueOf,
  type SetupOffer,
} from '../../../../features/worktree/newWorktreeSettings';
import { readMountSetupFact } from './readMountSetupFact';

const MOUNT = brandId<MountId>({ value: 'mount-payments' });
const OFFER: SetupOffer = {
  command: 'pnpm install',
  carried: 0,
  skipped: 0,
  state: 'offered',
  fact: 'it did not finish',
};

type StateParams = {
  readonly offer: SetupOffer | null;
  readonly facts?: Readonly<Record<string, string>>;
};

const stateOf =
  ({ offer, facts = {} }: StateParams) =>
  () => ({
    loadSetting: async () => (offer === null ? null : setupOfferValueOf({ offer })),
    mountSetupFacts: facts,
  });

describe('readMountSetupFact', () => {
  it('reads the line from the store after a restart, when nothing is in memory', async () => {
    expect(await readMountSetupFact({ get: stateOf({ offer: OFFER }), mountId: MOUNT })).toBe(
      'it did not finish',
    );
  });

  it('says nothing once the setup ran, over an older line in memory', async () => {
    const get = stateOf({ offer: { ...OFFER, state: 'done' }, facts: { [MOUNT]: 'it failed' } });

    expect(await readMountSetupFact({ get, mountId: MOUNT })).toBeNull();
  });

  it('keeps the line in memory when the offer was not saved', async () => {
    const get = stateOf({ offer: null, facts: { [MOUNT]: 'it failed' } });

    expect(await readMountSetupFact({ get, mountId: MOUNT })).toBe('it failed');
  });
});
