import { describe, expect, it } from 'vitest';
import { droppedCommitsOf, type RangeCommitRead } from './droppedCommitsOf';

const commit = (sha: string, subject: string, author: string): RangeCommitRead => ({
  sha,
  subject,
  author,
});

const ME = 'dev@harborline.test';
const COLLEAGUE = 'maria@harborline.test';

describe('droppedCommitsOf', () => {
  it('lets a push that drops nothing go free', () => {
    expect(droppedCommitsOf({ checkedAuthor: ME, lost: [], added: [], unseen: [] })).toEqual({
      kind: 'free',
    });
  });

  it('refuses a commit of another author that the new head does not carry', () => {
    const lost = [commit('c1', 'fix ledger-core rounding', COLLEAGUE)];
    expect(droppedCommitsOf({ checkedAuthor: ME, lost, added: [], unseen: lost })).toEqual({
      kind: 'refuse',
    });
  });

  it('refuses a colleague commit that was in the start head and was squashed away', () => {
    const lost = [commit('c1', 'fix ledger-core rounding', COLLEAGUE)];
    const added = [commit('n1', 'fix ledger-core', ME)];
    expect(droppedCommitsOf({ checkedAuthor: ME, lost, added, unseen: [] })).toEqual({
      kind: 'refuse',
    });
  });

  it('carries a commit that the new head holds again with the same author and subject', () => {
    const lost = [commit('c1', 'fix ledger-core rounding', COLLEAGUE)];
    const added = [commit('n1', 'fix ledger-core rounding', COLLEAGUE.toUpperCase())];
    expect(droppedCommitsOf({ checkedAuthor: ME, lost, added, unseen: lost })).toEqual({
      kind: 'free',
    });
  });

  it('asks about own commits on origin that the start head never had', () => {
    const lost = [commit('c1', 'wip from the laptop', ME), commit('c2', 'more', ME)];
    expect(droppedCommitsOf({ checkedAuthor: ME, lost, added: [], unseen: lost })).toEqual({
      kind: 'ask',
      unseenCommits: 2,
    });
  });

  it('lets own commits of the start head that were squashed or reworded go free', () => {
    const lost = [commit('c1', 'wip one', ME), commit('c2', 'wip two', ME)];
    const added = [commit('n1', 'add payments-api retry', ME)];
    expect(droppedCommitsOf({ checkedAuthor: ME, lost, added, unseen: [] })).toEqual({
      kind: 'free',
    });
  });

  it('asks when any range could not be read, and when the author is unknown', () => {
    const none: ReadonlyArray<RangeCommitRead> = [];
    const ask = { kind: 'ask', unseenCommits: null };
    expect(droppedCommitsOf({ checkedAuthor: ME, lost: null, added: none, unseen: none })).toEqual(
      ask,
    );
    expect(droppedCommitsOf({ checkedAuthor: ME, lost: none, added: null, unseen: none })).toEqual(
      ask,
    );
    expect(droppedCommitsOf({ checkedAuthor: ME, lost: none, added: none, unseen: null })).toEqual(
      ask,
    );
    expect(
      droppedCommitsOf({ checkedAuthor: null, lost: none, added: none, unseen: none }),
    ).toEqual(ask);
  });
});
