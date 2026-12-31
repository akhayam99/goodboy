// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { lookKeyOf } from '../../../shared/dock/lookKeyOf';
import { openAsks, type AskRefusal } from '../../../shared/dock/openAsks';
import { lookIntoEntries } from './lookIntoEntries';

const askKey = 'thread:ws-1:C1:1798000100.000100';

type RunParams = { readonly refusal: AskRefusal | null };

const runWith = async ({ refusal }: RunParams) => {
  const press = vi.fn(async () => refusal);
  const onRefused = vi.fn();
  const leave = openAsks.show({ ask: { key: lookKeyOf({ askKey }), press } });
  void lookIntoEntries({ askKey, onRefused })[0]?.run();
  await vi.waitFor(() => expect(press).toHaveBeenCalledTimes(1));
  await Promise.resolve();
  leave();
  return onRefused;
};

describe('lookIntoEntries', () => {
  it('stands only while a thread is open', () => {
    const onRefused = vi.fn();
    expect(lookIntoEntries({ askKey: null, onRefused })).toEqual([]);
    expect(lookIntoEntries({ askKey: 'mail:1', onRefused })).toEqual([]);
    expect(lookIntoEntries({ askKey, onRefused }).map(({ label }) => label)).toEqual([
      'Look into this thread',
    ]);
  });

  it('presses the look of the thread, and passes on why it did not start', async () => {
    const refusal = { reason: 'A question about this thread is still running.' };
    expect(await runWith({ refusal: null })).not.toHaveBeenCalled();
    expect(await runWith({ refusal })).toHaveBeenCalledWith({ refusal });
  });
});
