// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  PULL_REQUEST_PRESENTATION,
  type PullRequestPresentationState,
} from './pullRequestPresentation';
import { stateDescription } from './statePresentation';

const STATES = Object.keys(
  PULL_REQUEST_PRESENTATION,
) as ReadonlyArray<PullRequestPresentationState>;

describe('pull request presentation', () => {
  it('keeps a merged pull request distinct from a closed one on every axis', () => {
    const merged = PULL_REQUEST_PRESENTATION.merged;
    const closed = PULL_REQUEST_PRESENTATION.closed;

    expect(merged.label).not.toBe(closed.label);
    expect(merged.reason).not.toBe(closed.reason);
    expect(merged.tone).not.toBe(closed.tone);
    expect(merged.icon).not.toBe(closed.icon);
  });

  it('paints open and approved green, the queue amber, closed red and a draft gray', () => {
    expect(PULL_REQUEST_PRESENTATION.approved.tone).toBe('success');
    expect(PULL_REQUEST_PRESENTATION.open.tone).toBe('success');
    expect(PULL_REQUEST_PRESENTATION.queued.tone).toBe('warning');
    expect(PULL_REQUEST_PRESENTATION.closed.tone).toBe('danger');
    expect(PULL_REQUEST_PRESENTATION.draft.tone).toBe('draft');
    expect(PULL_REQUEST_PRESENTATION.approved.icon).not.toBe(PULL_REQUEST_PRESENTATION.open.icon);
  });

  it('gives every state a label and a reason, so colour is never the only carrier', () => {
    for (const state of STATES) {
      const presentation = PULL_REQUEST_PRESENTATION[state];
      expect(presentation.label.length, state).toBeGreaterThan(0);
      expect(presentation.reason.length, state).toBeGreaterThan(0);
    }
  });

  it('never lets two states share both an icon and a tone', () => {
    const seen = new Map<string, PullRequestPresentationState>();
    for (const state of STATES) {
      const presentation = PULL_REQUEST_PRESENTATION[state];
      const key = `${presentation.icon.displayName ?? presentation.icon.name}:${presentation.tone}`;
      const clash = seen.get(key);
      expect(clash, `${state} and ${clash} read identically`).toBeUndefined();
      seen.set(key, state);
    }
  });

  it('describes a pull request with its number, its state and why it is there', () => {
    expect(
      stateDescription({ presentation: PULL_REQUEST_PRESENTATION.closed, subject: 'PR #9' }),
    ).toBe('PR #9 closed, closed without being merged');
  });
});
