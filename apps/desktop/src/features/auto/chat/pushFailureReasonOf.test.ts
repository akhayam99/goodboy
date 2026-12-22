import { describe, expect, it } from 'vitest';
import { HOOK_FAILED_TITLE } from '@goodboy/core/auto/publish';
import { pushFailureReasonOf } from './pushFailureReasonOf';

const HOOK_LINES = [
  'turbo ERROR ledger-core#typecheck: command exited (1)',
  'ERROR run failed: command exited (1)',
  "error: failed to push some refs to 'github.com:harborline/ledger-core.git'",
].join('\n');

const RULES_REASON = "The remote's rules refused this push. Check the branch rules there.";

const REMOTE_TEXTS = {
  githubProtected: [
    'remote: error: GH006: Protected branch update failed for refs/heads/main.',
    ' ! [remote rejected] main -> main (protected branch hook declined)',
    "error: failed to push some refs to 'github.com:harborline/ledger-core.git'",
  ].join('\n'),
  githubPreReceive: [
    '! [remote rejected] hl/ledger-export -> hl/ledger-export (pre-receive hook declined)',
    "error: failed to push some refs to 'github.com:harborline/ledger-core.git'",
  ].join('\n'),
  gitlab: [
    'remote: GitLab: You are not allowed to force push code to a protected branch on this project.',
    'To gitlab.com:northwind/payments-api.git',
    ' ! [remote rejected] main -> main (pre-receive hook declined)',
    "error: failed to push some refs to 'gitlab.com:northwind/payments-api.git'",
  ].join('\n'),
  bitbucket: [
    "remote: Branch 'main' is configured to disallow rewriting history.",
    ' ! [remote rejected] main -> main (pre-receive hook declined)',
    "error: failed to push some refs to 'bitbucket.org:acme/notify-relay.git'",
  ].join('\n'),
};

describe('pushFailureReasonOf remote rules', () => {
  it.each(Object.entries(REMOTE_TEXTS))('blames the remote rules for %s', (_name, text) => {
    expect(pushFailureReasonOf({ text })).toEqual({ reason: RULES_REASON, detail: text });
  });
});

describe('pushFailureReasonOf', () => {
  it('words a failed hook as one sentence and keeps the hook lines as detail', () => {
    expect(pushFailureReasonOf({ text: `${HOOK_FAILED_TITLE}\n${HOOK_LINES}` })).toEqual({
      reason: "The project's pre-push hook failed. Fix what it reports, then push again.",
      detail: HOOK_LINES,
    });
  });

  it('words a gate that held the push because the agent did not finish', () => {
    expect(pushFailureReasonOf({ text: 'the agent did not finish its work' })).toEqual({
      reason:
        'The agent stopped before it finished, so nothing was pushed. Ask it to finish first.',
      detail: null,
    });
  });

  it('words red checks', () => {
    expect(pushFailureReasonOf({ text: 'the checks are red' }).reason).toBe(
      'The checks are red, so nothing was pushed. Fix them, then push again.',
    );
  });

  it('words a lost lease and keeps no raw line when the app wrote the message', () => {
    expect(
      pushFailureReasonOf({ text: 'Origin changed. Check again before force pushing.' }),
    ).toEqual({
      reason: 'Origin changed since the checks. Push again to read it fresh.',
      detail: null,
    });
  });

  it('words a lease push that had no commit to expect', () => {
    const text = 'gh validation failed: a lease push needs the commit it expects on origin';
    expect(pushFailureReasonOf({ text })).toEqual({
      reason: "Origin couldn't be read. Push again to read it fresh.",
      detail: null,
    });
  });

  it('words a refused access and keeps the host output', () => {
    const text = 'remote: Permission to harborline/ledger-core.git denied to notify-relay-bot.';
    expect(pushFailureReasonOf({ text })).toEqual({
      reason: 'The remote refused access to the branch.',
      detail: text,
    });
  });

  it('words a rejected ref from git and keeps its lines', () => {
    const text = ' ! [rejected] hl/ledger-export -> hl/ledger-export (stale info)';
    expect(pushFailureReasonOf({ text })).toEqual({
      reason: 'Origin changed since the checks. Push again to read it fresh.',
      detail: text.trim(),
    });
  });

  it('shows a short message of the app as a sentence', () => {
    expect(
      pushFailureReasonOf({ text: 'this push would drop commits of another author from origin' }),
    ).toEqual({
      reason: 'This push would drop commits of another author from origin.',
      detail: null,
    });
  });

  it('never shows a raw shell line as the sentence', () => {
    const text = `Command failed with exit code 1.\n${'payments-api '.repeat(20)}`;
    expect(pushFailureReasonOf({ text })).toEqual({
      reason: "The push didn't go through. Push again, or open the detail for the cause.",
      detail: text.trim(),
    });
  });
});
