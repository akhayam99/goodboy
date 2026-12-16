import { describe, expect, it } from 'vitest';
import { parseDelegateSpec } from './delegateSpec';
import { reviewRefusalOf, reviewWorkOfPatch } from './reviewGate';
import { isModelNamedIn, isPullNamedIn, isReviewAskedIn } from './userAskOf';

describe('what the user asked for in a message', () => {
  it('reads a review ask', () => {
    expect(isReviewAskedIn({ text: 'run a review of the retry cap change' })).toBe(true);
    expect(isReviewAskedIn({ text: 'Please REVIEW it' })).toBe(true);
    expect(isReviewAskedIn({ text: 'raise the retry cap to five' })).toBe(false);
    expect(isReviewAskedIn({ text: 'preview the page' })).toBe(false);
  });

  it('reads a model name whatever the spaces, dashes and case', () => {
    expect(isModelNamedIn({ text: 'with a Fable 5.2 agent', model: 'fable-5.2' })).toBe(true);
    expect(isModelNamedIn({ text: 'with a fable-5.2 agent', model: 'Fable 5.2' })).toBe(true);
    expect(isModelNamedIn({ text: 'with a Fable 5.1 agent', model: 'fable-5.2' })).toBe(false);
    expect(isModelNamedIn({ text: 'anything', model: '  ' })).toBe(false);
  });

  it('never takes another version or a longer name for the one named', () => {
    const text = 'Review with a Fable 5.2 agent.';

    expect(isModelNamedIn({ text, model: 'Fable 5.2' })).toBe(true);
    expect(isModelNamedIn({ text, model: 'Fable 5' })).toBe(false);
    expect(isModelNamedIn({ text, model: 'fable-5.2-fast' })).toBe(false);
    expect(isModelNamedIn({ text: 'use fable 5.20', model: 'fable 5.2' })).toBe(false);
  });

  it('reads a named pull request', () => {
    expect(isPullNamedIn({ text: 'review #2790' })).toBe(true);
    expect(isPullNamedIn({ text: 'review pull request 12' })).toBe(true);
    expect(isPullNamedIn({ text: 'see https://example.test/acme/ledger-core/pull/48' })).toBe(true);
    expect(isPullNamedIn({ text: 'review the change' })).toBe(false);
  });
});

describe('the diff of a named pull request', () => {
  const patch = [
    'diff --git a/src/retry/policy.ts b/src/retry/policy.ts',
    '--- a/src/retry/policy.ts',
    '+++ b/src/retry/policy.ts',
    '@@ -1,1 +1,2 @@',
    '-const cap = 3;',
    '+const cap = 5;',
    '+const floor = 1;',
  ].join('\n');

  it('counts its lines and files', () => {
    expect(reviewWorkOfPatch({ patch, isForcePush: false })).toEqual({
      lines: 3,
      paths: ['src/retry/policy.ts'],
      isForcePush: false,
    });
  });

  it('is refused as small with words about the named target, and admitted past the floor', () => {
    const small = reviewRefusalOf({
      work: reviewWorkOfPatch({ patch, isForcePush: false }),
      scope: 'named',
    });

    expect(small).toContain('The pull request or branch you named is 3 changed lines');
    expect(small).toContain('"userAsked":true');
    expect(reviewRefusalOf({ work: { lines: 201, paths: [], isForcePush: false } })).toBeNull();
  });
});

describe('the userAsked field of a child', () => {
  const spec = ({ userAsked }: { readonly userAsked?: unknown }) =>
    parseDelegateSpec({
      text: JSON.stringify({
        children: [
          {
            role: 'reviewer',
            task: 'review the change',
            reason: 'judge it',
            ...(userAsked !== undefined && { userAsked }),
          },
        ],
      }),
    });

  it('is read only as true', () => {
    const asked = spec({ userAsked: true });
    const loose = spec({ userAsked: 'yes' });
    const absent = spec({});

    expect(asked.kind === 'ok' && asked.children[0]?.isUserAsked).toBe(true);
    expect(loose.kind === 'ok' && loose.children[0]?.isUserAsked).toBe(false);
    expect(absent.kind === 'ok' && absent.children[0]?.isUserAsked).toBe(false);
  });

  it('changes the request hash, so the same block with the flag is a new request', () => {
    const asked = spec({ userAsked: true });
    const absent = spec({});

    expect(asked.kind === 'ok' && absent.kind === 'ok' && asked.hash !== absent.hash).toBe(true);
  });

  it('reads a long run of slashes in linear time', () => {
    const text = `${'/'.repeat(200_000)}pull${'/'.repeat(200_000)}x ${'#'.repeat(50_000)}`;
    const started = Date.now();

    expect(isPullNamedIn({ text })).toBe(false);
    expect(isReviewAskedIn({ text })).toBe(false);
    expect(isModelNamedIn({ text, model: 'Fable 5.2' })).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
