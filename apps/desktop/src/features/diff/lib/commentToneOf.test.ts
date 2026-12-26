// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { commentToneOf } from './commentToneOf';

const WORK = { agentId: null, isQueued: false };

describe('commentToneOf', () => {
  it('is amber for a comment that waits for you, over one that is being fixed', () => {
    expect(commentToneOf({ thread: { waiting: 'fix' }, current: 'info' })).toBe('warning');
    expect(commentToneOf({ thread: { work: WORK }, current: 'warning' })).toBe('warning');
  });

  it('is blue while an agent works on one, and has no colour for an open one', () => {
    expect(commentToneOf({ thread: { work: WORK }, current: null })).toBe('info');
    expect(commentToneOf({ thread: {}, current: null })).toBeNull();
  });
});
