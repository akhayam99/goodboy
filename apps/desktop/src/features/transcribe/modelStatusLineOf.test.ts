import { describe, expect, it } from 'vitest';
import { modelStatusOf } from '../../shared/speechModel/testing/modelStatusOf';
import { modelStatusLineOf } from './modelStatusLineOf';

describe('modelStatusLineOf', () => {
  it('shows nothing before the first status', () => {
    expect(modelStatusLineOf({ status: null, variant: 'settings' })).toBeNull();
  });

  it.each(['not-offered', 'unpublished', 'verifying', 'ready'] as const)(
    'shows nothing while the model is %s',
    (state) => {
      expect(
        modelStatusLineOf({ status: modelStatusOf({ state }), variant: 'settings' }),
      ).toBeNull();
    },
  );

  it('shows nothing for an idle model that was never touched', () => {
    expect(
      modelStatusLineOf({ status: modelStatusOf({ state: 'idle' }), variant: 'meeting' }),
    ).toBeNull();
  });

  it('shows a quiet progress line with the percent and the size', () => {
    const line = modelStatusLineOf({
      status: modelStatusOf({ state: 'downloading', doneBytes: 287_000_000 }),
      variant: 'meeting',
    });
    expect(line?.text).toBe('Downloading the speech model, 50% of 547 MB');
    expect(line?.tone).toBe('quiet');
  });

  it('offers Cancel only in Settings', () => {
    const status = modelStatusOf({ state: 'downloading', doneBytes: 1 });
    expect(modelStatusLineOf({ status, variant: 'settings' })?.action).toBe('cancel');
    expect(modelStatusLineOf({ status, variant: 'meeting' })?.action).toBeNull();
  });

  it('never goes over 100 percent', () => {
    const line = modelStatusLineOf({
      status: modelStatusOf({ state: 'downloading', doneBytes: 900_000_000 }),
      variant: 'meeting',
    });
    expect(line?.text).toContain('100%');
  });

  it.each([
    [
      'low-disk',
      'Not enough free space for the speech model (547 MB). Free some space, then retry.',
    ],
    ['network', "Couldn't download the speech model. Check your connection, then retry."],
    ['missing', "The speech model isn't available to download right now. Retry later."],
    ['checksum', "The speech model didn't pass its integrity check. Retry downloads it again."],
    ['corrupt', 'Speech engine stopped: the model is damaged. Retry downloads it again.'],
    ['disk', "Couldn't save the speech model. Check the free space, then retry."],
  ] as const)('writes the %s failure in plain words with Retry', (failure, text) => {
    const line = modelStatusLineOf({
      status: modelStatusOf({ state: 'failed', failure, message: 'a detail from Rust' }),
      variant: 'meeting',
    });
    expect(line).toEqual({
      text,
      tone: 'problem',
      action: 'retry',
      actionLabel: 'Retry download',
      percent: null,
    });
  });

  it('offers a start after a cancel', () => {
    const line = modelStatusLineOf({
      status: modelStatusOf({ state: 'idle', message: 'The download was cancelled.' }),
      variant: 'settings',
    });
    expect(line?.text).toBe('The speech model download was cancelled.');
    expect(line?.action).toBe('retry');
    expect(line?.actionLabel).toBe('Start download');
  });

  it('falls back to the Rust message, then to a plain line, when a failure has no kind', () => {
    const withMessage = modelStatusLineOf({
      status: modelStatusOf({ state: 'failed', failure: null, message: 'The manifest is old.' }),
      variant: 'meeting',
    });
    const bare = modelStatusLineOf({
      status: modelStatusOf({ state: 'failed', failure: null, message: null }),
      variant: 'meeting',
    });
    expect(withMessage?.text).toBe('The manifest is old.');
    expect(bare?.text).toBe("The speech model isn't ready.");
  });
});
