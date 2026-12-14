import { describe, expect, it } from 'vitest';
import { withMountsReserved } from './withMountsReserved';

const pause = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) {
    await Promise.resolve();
  }
};

describe('reserving the mounts of a Lead start', () => {
  it('runs two starts on one mount one after the other', async () => {
    const log: Array<string> = [];
    const start = (name: string) =>
      withMountsReserved({
        mountIds: ['mount-ledger-core'],
        run: async () => {
          log.push(`${name} in`);
          await pause();
          log.push(`${name} out`);
        },
      });

    await Promise.all([start('first'), start('second')]);

    expect(log).toEqual(['first in', 'first out', 'second in', 'second out']);
  });

  it('lets starts on other mounts run side by side, and releases after a failure', async () => {
    const log: Array<string> = [];
    const start = (mountId: string) =>
      withMountsReserved({
        mountIds: [mountId],
        run: async () => {
          log.push(`${mountId} in`);
          await pause();
          log.push(`${mountId} out`);
        },
      });

    await Promise.all([start('mount-ledger-core'), start('mount-notify-relay')]);

    expect(log.slice(0, 2)).toEqual(['mount-ledger-core in', 'mount-notify-relay in']);
    await expect(
      withMountsReserved({
        mountIds: ['mount-ledger-core'],
        run: async () => {
          throw new Error('the start failed');
        },
      }),
    ).rejects.toThrow('the start failed');
    expect(
      await withMountsReserved({ mountIds: ['mount-ledger-core'], run: async () => 'ok' }),
    ).toBe('ok');
  });
});
