import { describe, expect, it } from 'vitest';
import { AUTO_REFUSAL_CODES, AUTO_REFUSAL_USER_REASON } from '@goodboy/core/auto';
import { aView } from '../testing/autoViewFixtures';
import { refusalNoticeOf } from './refusalNoticeOf';
import { waitingTextOf } from './waitingTextOf';

describe('the notice of a refused hand over', () => {
  it('names the role that was not started and why, in the user voice', () => {
    expect(
      refusalNoticeOf({
        refusal: { action: 'delegate', code: 'mount_ambiguous', roles: ['implementer'] },
      }),
    ).toBe(
      "The Lead tried to start an Implementer. Not started: more than one folder fits and it didn't say which. The Lead is choosing again.",
    );
  });

  it('joins several roles once each and falls back to an agent with none', () => {
    expect(
      refusalNoticeOf({
        refusal: {
          action: 'delegate',
          code: 'budget',
          roles: ['implementer', 'tester', 'implementer'],
        },
      }),
    ).toContain(
      'The Lead tried to start Implementer and Tester. Not started: the conversation reached its limit',
    );
    expect(
      refusalNoticeOf({ refusal: { action: 'block', code: 'spec_invalid', roles: [] } }),
    ).toContain(
      'The Lead tried to start an agent. Not started: the request had no role or no task, or named something that is not there.',
    );
  });

  it('words a refused answer and a refused finish as what they are', () => {
    expect(
      refusalNoticeOf({ refusal: { action: 'answer', code: 'question_unknown', roles: [] } }),
    ).toBe(
      "The Lead's answer to an agent was not sent: it answered a question nobody asked. The Lead is choosing again.",
    );
    expect(
      refusalNoticeOf({ refusal: { action: 'finish', code: 'tree_busy', roles: [] } }),
    ).toContain('The Lead tried to finish. Not finished: the conversation was busy.');
  });

  it('says a refused edit changed nothing', () => {
    expect(refusalNoticeOf({ refusal: { action: 'edit', code: 'edit_too_big', roles: [] } })).toBe(
      'The Lead tried to edit a file. Not edited: the change is past what the Lead edits itself. The Lead is choosing again.',
    );
  });

  it('has a user reason for every refusal code and survives an unknown one', () => {
    for (const code of AUTO_REFUSAL_CODES) {
      expect(AUTO_REFUSAL_USER_REASON[code].length).toBeGreaterThan(0);
    }
    expect(
      refusalNoticeOf({ refusal: { action: 'delegate', code: 'not_a_code', roles: [] } }),
    ).toContain("Not started: the request wasn't valid.");
  });

  it('never reads a mounted row as a refusal in the wait strip', () => {
    const mounted = {
      action: 'mount',
      code: 'mounted',
      roles: [],
      mount: {
        project: 'notify-relay',
        branch: 'ak/feat-new-explore',
        reason: 'The user asked for it.',
        state: 'done' as const,
      },
    };

    expect(waitingTextOf({ view: aView({ phase: 'merging', pendingRefusal: mounted }) })).toBe(
      'The Lead is reading the results',
    );
    expect(
      waitingTextOf({ view: aView({ phase: 'waiting', pendingRefusal: mounted }) }),
    ).not.toMatch(/refused|Not started|Not added/);
  });

  it('says a project on another branch as a project, never as an agent', () => {
    expect(
      refusalNoticeOf({ refusal: { action: 'mount', code: 'mount_elsewhere', roles: [] } }),
    ).toBe(
      'The Lead tried to add a project. Not added: that project is already added on another branch. The Lead is choosing again.',
    );
  });

  it('takes the wait strip while the refusal waits for Auto, over the reading line', () => {
    const refusal = { action: 'delegate', code: 'mount_missing', roles: ['docs'] };

    expect(waitingTextOf({ view: aView({ phase: 'merging', pendingRefusal: refusal }) })).toBe(
      refusalNoticeOf({ refusal }),
    );
    expect(waitingTextOf({ view: aView({ phase: 'merging' }) })).toBe(
      'The Lead is reading the results',
    );
    expect(waitingTextOf({ view: aView({ phase: 'deciding', pendingRefusal: refusal }) })).toBe(
      'Deciding what to do next',
    );
  });
});
