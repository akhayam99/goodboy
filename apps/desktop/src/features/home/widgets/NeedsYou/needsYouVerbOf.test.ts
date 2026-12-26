// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { needsYouVerbOf } from './needsYouVerbOf';

describe('needsYouVerbOf', () => {
  it('names the move: Answer a question, Review a plan, Open the session for the rest', () => {
    expect(needsYouVerbOf({ reason: 'open-question' })).toBe('Answer');
    expect(needsYouVerbOf({ reason: 'plan-approval' })).toBe('Review plan');
    expect(needsYouVerbOf({ reason: 'needs-approval' })).toBe('Read the request');
    expect(needsYouVerbOf({ reason: 'browser-ask' })).toBe('Open the tab');
    expect(needsYouVerbOf({ reason: 'ci-failed' })).toBe('Open the session');
    expect(needsYouVerbOf({ reason: null })).toBe('Open the session');
  });
});
