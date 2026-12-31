import { describe, expect, it } from 'vitest';
import { draftSourcesOf } from './draftSourcesOf';
import { newThreadTurn } from './newThreadTurn';
import type { TeamChatTurn } from './teamChatTypes';
import type { LookSource } from './threadLookTypes';

const sourceOf = (change: Partial<LookSource>): LookSource => ({
  key: 'here',
  label: 'This thread',
  read: 'whole',
  place: null,
  replaces: [],
  ...change,
});
const HERE = sourceOf({});
const BUGS = sourceOf({ key: 'thread:th1', label: '#bugs' });
const TASK = sourceOf({ key: 'task:LED-12', label: 'LED-12' });

const turnOf = (change: Partial<TeamChatTurn>): TeamChatTurn => ({
  ...newThreadTurn({ id: 'one', question: 'Is this bug real?' }),
  status: 'done',
  answer: 'Yes.',
  sources: [HERE],
  ...change,
});

const sourcesOf = (
  turns: ReadonlyArray<TeamChatTurn>,
  change: Partial<Parameters<typeof draftSourcesOf>[0]> = {},
) =>
  draftSourcesOf({ cover: null, isTalk: false, turns, hasGoal: false, hasWay: false, ...change });

describe('draftSourcesOf', () => {
  it('names all the answer read', () => {
    expect(sourcesOf([turnOf({ sources: [HERE, BUGS, TASK] })])).toBe(
      'this thread, #bugs and LED-12',
    );
  });

  it('never names what was not read, and says when only a part was', () => {
    const sentry = sourceOf({ key: 'tracker:sentry', label: 'Sentry', read: 'none' });
    const linear = sourceOf({ key: 'tracker:linear', label: 'Linear', read: 'part' });

    expect(sourcesOf([turnOf({ sources: [HERE, sentry, linear] })])).toBe(
      'this thread and part of Linear',
    );
    expect(sourcesOf([turnOf({ sources: [HERE, sentry] })])).toBe('this thread and what you asked');
  });

  it('leaves out what an answer from a meeting read, since the draft never sees it', () => {
    const planning = sourceOf({ key: 'meeting:me1', label: 'Planning' });

    expect(sourcesOf([turnOf({ hasMeeting: true, sources: [HERE, BUGS, planning] })])).toBe(
      'this thread and what you asked',
    );
  });

  it('names a place once when two answers read it, as a part when one read only a part', () => {
    const part = sourceOf({ key: 'channel:C2', label: '#bugs', read: 'part' });

    expect(
      sourcesOf([turnOf({ sources: [HERE, BUGS] }), turnOf({ sources: [HERE, part, TASK] })]),
    ).toBe('this thread, part of #bugs and LED-12');
  });

  it('names the cut of the thread, the reply you asked Fido for and how you write', () => {
    expect(
      sourcesOf([turnOf({ sources: [HERE, BUGS] })], {
        cover: 'the first and the last 48 messages',
        hasGoal: true,
        hasWay: true,
      }),
    ).toBe('the first and the last 48 messages, what you asked, #bugs and how you write');
  });

  it('shortens a long name like the line under the answer', () => {
    const long = sourceOf({ key: 'thread:th2', label: '#settlement-export-and-reconciliation' });

    expect(sourcesOf([turnOf({ sources: [HERE, long] })])).toMatch(/^this thread and #.{1,26}…$/);
  });
});
