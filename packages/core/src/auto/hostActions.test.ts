import { describe, expect, it } from 'vitest';
import { hostActionKeyOf, hostActionsOf } from './hostActions';

const TEXT = [
  '<<pr-comment>>The ledger export is ready for review.<</pr-comment>>',
  '<<thread-reply id="PRRT_kwDOledger1">>Fixed in the last commit.<</thread-reply>>',
  '<<thread-resolve id="PRRT_kwDOledger2"> ><</thread-resolve>>',
  '<<thread-resolve id="PRRT_kwDOledger2">><</thread-resolve>>',
].join('\n');

describe('hostActionsOf', () => {
  it('reads a comment, a thread reply and a resolve in order', () => {
    expect(hostActionsOf({ text: TEXT })).toEqual([
      { kind: 'comment', body: 'The ledger export is ready for review.' },
      { kind: 'reply', threadId: 'PRRT_kwDOledger1', body: 'Fixed in the last commit.' },
      { kind: 'resolve', threadId: 'PRRT_kwDOledger2' },
    ]);
  });

  it('drops an action without a body or with a thread id that is not a review thread', () => {
    expect(
      hostActionsOf({
        text: '<<pr-comment>>  <</pr-comment>><<thread-reply id="x">>hi<</thread-reply>><<thread-resolve>><</thread-resolve>>',
      }),
    ).toEqual([]);
  });

  it('reads nothing from a plain text', () => {
    expect(hostActionsOf({ text: 'Done.' })).toEqual([]);
  });
});

describe('hostActionsOf on hostile input', () => {
  const REPEATS = 50_000;

  it.each([
    ['unclosed comment markers', '<<pr-comment>>a'.repeat(REPEATS)],
    ['unclosed replies', '<<thread-reply id="PRRT_a">>a'.repeat(REPEATS)],
    ['open markers with long attributes', `<<pr-comment ${'a="b" '.repeat(REPEATS)}`],
    ['bare openers', '<<'.repeat(REPEATS)],
  ])('reads %s in linear time', (_name, text) => {
    expect(hostActionsOf({ text })).toEqual([]);
  });

  it('stops at the cap of actions on many closed blocks', () => {
    const text = '<<pr-comment>>a<</pr-comment>>'.repeat(REPEATS);
    expect(hostActionsOf({ text })).toHaveLength(20);
  });
});

describe('hostActionKeyOf', () => {
  const action = { kind: 'comment', body: 'Ready.' } as const;

  it('is the same for the same tree, action and body', () => {
    expect(hostActionKeyOf({ treeId: 'tree-1', action })).toBe(
      hostActionKeyOf({ treeId: 'tree-1', action: { ...action } }),
    );
  });

  it('differs by tree, target and body', () => {
    const base = hostActionKeyOf({ treeId: 'tree-1', action });
    expect(hostActionKeyOf({ treeId: 'tree-2', action })).not.toBe(base);
    expect(
      hostActionKeyOf({ treeId: 'tree-1', action: { kind: 'comment', body: 'Other.' } }),
    ).not.toBe(base);
    expect(
      hostActionKeyOf({
        treeId: 'tree-1',
        action: { kind: 'reply', threadId: 'PRRT_a', body: 'Ready.' },
      }),
    ).not.toBe(
      hostActionKeyOf({
        treeId: 'tree-1',
        action: { kind: 'reply', threadId: 'PRRT_b', body: 'Ready.' },
      }),
    );
  });
});
