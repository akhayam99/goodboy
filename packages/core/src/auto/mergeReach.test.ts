import { describe, expect, it } from 'vitest';
import { parseDelegateSpec } from './delegateSpec';
import { DEFAULT_MERGE_REACH, isRunMergeOn, parseMergeReach } from './mergeReach';
import { buildAutoSystemPrompt } from './prompt';

describe('the workspace merging choice', () => {
  it('reads a stored choice and its method', () => {
    expect(parseMergeReach({ raw: '{"merging":"green","method":"rebase"}' })).toEqual({
      merging: 'green',
      method: 'rebase',
    });
  });

  it.each([null, '', 'not json', '{"merging":"always","method":"octopus"}'])(
    'falls back to the goal or the workflow for %s',
    (raw) => {
      expect(parseMergeReach({ raw })).toEqual(DEFAULT_MERGE_REACH);
    },
  );

  it('merges when green always, at the goal only when asked, and never at never', () => {
    expect(isRunMergeOn({ merging: 'green', isMergeAsked: false })).toBe(true);
    expect(isRunMergeOn({ merging: 'goal', isMergeAsked: true })).toBe(true);
    expect(isRunMergeOn({ merging: 'goal', isMergeAsked: false })).toBe(false);
    expect(isRunMergeOn({ merging: 'never', isMergeAsked: true })).toBe(false);
  });

  it('tells the Lead to mark the scribe only when asked, and keeps release and deploy out', () => {
    const prompt = buildAutoSystemPrompt({});

    expect(prompt).toContain(
      '- scribe (text): write pull request text, comments and replies, which the app publishes; `"merge":true` if goal or guidance asks to merge.',
    );
    expect(prompt).toContain('Never release, deploy or publish');
  });

  it('reads a merge ask on a child and keys it in the spec hash', () => {
    const base = { role: 'scribe', task: 't', reason: 'r' };
    const asked = parseDelegateSpec({
      text: JSON.stringify({ children: [{ ...base, merge: true }] }),
    });
    const plain = parseDelegateSpec({ text: JSON.stringify({ children: [base] }) });
    if (asked.kind !== 'ok' || plain.kind !== 'ok') {
      throw new Error('both specs were expected to parse');
    }

    expect(asked.children[0]?.isMergeAsked).toBe(true);
    expect(plain.children[0]?.isMergeAsked).toBe(false);
    expect(asked.hash).not.toBe(plain.hash);
  });
});
