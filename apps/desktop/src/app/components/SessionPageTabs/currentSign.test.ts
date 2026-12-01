import { describe, expect, it } from 'vitest';
import type { LensKind } from '../../../store';
import { pagesOf, type Page } from '../../../features/session/pageRegistry';
import { currentSignOf } from './currentSign';

const ALL_LENSES: ReadonlyArray<LensKind | null> = [
  null,
  'branch',
  'review',
  'pr',
  'files',
  'workflows',
  'orchestrated',
  'plans',
  'linear',
  'gitlab_issues',
  'jira_issues',
  'slack_threads',
  'github_issue',
];

const cardPages = (): ReadonlyArray<Page> => pagesOf();

const NO_PAGES: ReadonlyArray<Page> = [];

const SHOWN_VARIANTS = [
  { name: 'pages shown', pages: cardPages() },
  { name: 'pages folded', pages: NO_PAGES },
];

describe('currentSignOf', () => {
  it.each(SHOWN_VARIANTS)('carries exactly one sign for every lens: $name', ({ pages }) => {
    for (const activeLens of ALL_LENSES) {
      for (const hasStudioOver of [false, true]) {
        const sign = currentSignOf({ activeLens, pages, hasStudioOver });
        const marked = [
          ...pages.filter((page) => page.id === sign).map((page) => page.id),
          ...(sign === 'session' || sign === 'remembered' ? ['session-row'] : []),
        ];
        expect(marked).toHaveLength(1);
      }
    }
  });

  it('marks the page row whose lens is open', () => {
    const pages = cardPages();
    expect(currentSignOf({ activeLens: null, pages, hasStudioOver: false })).toBe('overview');
    expect(currentSignOf({ activeLens: 'workflows', pages, hasStudioOver: false })).toBe('runs');
  });

  it('marks the session row on the linked records', () => {
    const pages = cardPages();
    for (const activeLens of ['linear', 'slack_threads'] as const) {
      expect(currentSignOf({ activeLens, pages, hasStudioOver: false })).toBe('session');
    }
  });

  it('marks the session row when the pages are folded', () => {
    expect(currentSignOf({ activeLens: 'workflows', pages: NO_PAGES, hasStudioOver: false })).toBe(
      'session',
    );
  });

  it('remembers the session while a studio sits over it', () => {
    expect(
      currentSignOf({ activeLens: 'workflows', pages: cardPages(), hasStudioOver: true }),
    ).toBe('remembered');
  });
});
