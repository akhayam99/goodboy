// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { requestStateOf } from './requestStateOf';

const OPEN = { state: 'open', isDraft: false, reviewDecision: null } as const;

describe('requestStateOf', () => {
  it.each([
    [OPEN, 'open'],
    [{ ...OPEN, reviewDecision: 'review_required' }, 'open'],
    [{ ...OPEN, reviewDecision: 'approved' }, 'approved'],
    [{ ...OPEN, isDraft: true, reviewDecision: 'approved' }, 'draft'],
    [{ ...OPEN, state: 'queued' }, 'queued'],
    [{ ...OPEN, state: 'merged', isDraft: true }, 'merged'],
    [{ ...OPEN, state: 'closed' }, 'closed'],
  ] as const)('reads %j as %s', (request, state) => {
    expect(requestStateOf({ request })).toBe(state);
  });
});
