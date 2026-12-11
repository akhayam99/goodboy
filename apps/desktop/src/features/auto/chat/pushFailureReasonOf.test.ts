import { describe, expect, it } from 'vitest';
import { pushFailureReasonOf } from './pushFailureReasonOf';

const HOOK_OUTPUT = [
  'Not pushed: turbo ERROR ledger-core#typecheck: command exited (1)',
  'ERROR run failed: command exited (1)',
  "error: failed to push some refs to 'github.com:harborline/ledger-core.git'",
].join('\n');

describe('pushFailureReasonOf', () => {
  it('names a failed check before the push and keeps the whole output as detail', () => {
    expect(pushFailureReasonOf({ text: HOOK_OUTPUT })).toEqual({
      reason: 'A check before the push failed. Fix it and push again.',
      detail: HOOK_OUTPUT,
    });
  });

  it('names a refused access', () => {
    const text = 'remote: Permission to harborline/ledger-core.git denied to notify-relay-bot.';
    expect(pushFailureReasonOf({ text }).reason).toBe('The remote refused access to the branch.');
  });

  it('names a branch that moved on the remote', () => {
    const text = ' ! [rejected] hl/ledger-export -> hl/ledger-export (stale info)';
    expect(pushFailureReasonOf({ text }).reason).toBe(
      'The remote branch moved since the last fetch.',
    );
  });

  it('shows a short unknown message as it is, with no detail', () => {
    expect(pushFailureReasonOf({ text: 'The branch is gone.' })).toEqual({
      reason: 'The branch is gone.',
      detail: null,
    });
  });

  it('shows the first line of a long unknown message and keeps the rest as detail', () => {
    const text = `Something odd happened\n${'payments-api '.repeat(20)}`;
    const failure = pushFailureReasonOf({ text });
    expect(failure.reason).toBe('Something odd happened');
    expect(failure.detail).toBe(text.trim());
  });
});
