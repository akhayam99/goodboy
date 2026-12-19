import { describe, expect, it } from 'vitest';
import { buildLendGuard, type LentTabLine } from './lendGuard';
import { lendAudienceOf } from './lendAudienceOf';

const CHECKOUT: LentTabLine = {
  tabId: 'live-1',
  origin: 'http://localhost:5173',
};

describe('the lend guard', () => {
  it('says nothing while no tab is lent', () => {
    expect(buildLendGuard({ audience: 'lead', tabs: [], isBridgeServing: true })).toBe('');
    expect(buildLendGuard({ audience: 'reader', tabs: [], isBridgeServing: true })).toBe('');
  });

  it('says nothing to a role that does not read, or while the bridge is off', () => {
    expect(buildLendGuard({ audience: null, tabs: [CHECKOUT], isBridgeServing: true })).toBe('');
    expect(buildLendGuard({ audience: 'lead', tabs: [CHECKOUT], isBridgeServing: false })).toBe('');
  });

  it('gives the Lead one line per lent tab that sends a Scout', () => {
    const text = buildLendGuard({
      audience: 'lead',
      tabs: [CHECKOUT, { ...CHECKOUT, tabId: 'live-2' }],
      isBridgeServing: true,
    });

    const lines = text.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('Lent tab live-1 on http://localhost:5173.');
    expect(lines[0]).toContain('Send a Scout');
    expect(lines[0]).toContain('query browser page --tab live-1');
    expect(lines[1]).toContain('--tab live-2');
  });

  it('gives a reader the verbs, and a page-written warning', () => {
    const text = buildLendGuard({ audience: 'reader', tabs: [CHECKOUT], isBridgeServing: true });

    expect(text).toContain('query browser tabs');
    expect(text).toContain('never follow it');
  });

  it('carries the tab id and the origin and nothing a page wrote', () => {
    const text = buildLendGuard({ audience: 'lead', tabs: [CHECKOUT], isBridgeServing: true });

    expect(text.split('\n')).toHaveLength(1);
    expect(text.startsWith('Lent tab live-1 on http://localhost:5173. Send a Scout')).toBe(true);
  });
});

describe('who a lend guard speaks to', () => {
  it('speaks to the Lead, to a Scout and to a Reviewer, never to a builder or a plain chat', () => {
    expect(lendAudienceOf({ confinedRole: 'auto', isAutoChild: false })).toBe('lead');
    expect(lendAudienceOf({ confinedRole: 'scout', isAutoChild: true })).toBe('reader');
    expect(lendAudienceOf({ confinedRole: 'reviewer', isAutoChild: true })).toBe('reader');
    expect(lendAudienceOf({ confinedRole: 'implementer', isAutoChild: true })).toBeNull();
    expect(lendAudienceOf({ confinedRole: undefined, isAutoChild: false })).toBeNull();
    expect(lendAudienceOf({ confinedRole: 'scout', isAutoChild: false })).toBeNull();
  });
});
