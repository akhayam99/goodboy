import { describe, expect, it } from 'vitest';
import { parseDelegateSpec } from './delegateSpec';
import { DEFAULT_MERGE_REACH, parseMergeReach, runMergeChoiceOf } from './mergeReach';
import { buildAutoSystemPrompt } from './prompt';

describe('the workspace merging choice', () => {
  it('reads a stored choice and its method', () => {
    expect(parseMergeReach({ raw: '{"merging":"green","method":"rebase"}' })).toEqual({
      merging: 'green',
      method: 'rebase',
    });
  });

  it('keeps a stored choice of the goal or the workflow', () => {
    expect(parseMergeReach({ raw: '{"merging":"goal","method":"squash"}' })).toEqual({
      merging: 'goal',
      method: 'squash',
    });
  });

  it.each([
    null,
    '',
    '"goal"',
    '{"method":"squash"}',
    'not json',
    '{"merging":"always","method":"octopus"}',
  ])('asks once and never merges by itself for %s', (raw) => {
    expect(parseMergeReach({ raw })).toEqual(DEFAULT_MERGE_REACH);
    expect(DEFAULT_MERGE_REACH.merging).toBe('ask');
  });

  it('merges when green always, at the goal only when asked, and never at never', () => {
    expect(runMergeChoiceOf({ merging: 'green', isMergeAsked: false })).toBe('on');
    expect(runMergeChoiceOf({ merging: 'goal', isMergeAsked: true })).toBe('on');
    expect(runMergeChoiceOf({ merging: 'ask', isMergeAsked: true })).toBe('ask');
    expect(runMergeChoiceOf({ merging: 'ask', isMergeAsked: false })).toBe('off');
    expect(runMergeChoiceOf({ merging: 'goal', isMergeAsked: false })).toBe('off');
    expect(runMergeChoiceOf({ merging: 'never', isMergeAsked: true })).toBe('off');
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
