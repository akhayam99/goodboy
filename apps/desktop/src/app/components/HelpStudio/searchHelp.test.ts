// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ReleaseEntry } from '../../../features/changelog/parseChangelog';
import { GUIDE_CHAPTERS } from '../../../features/settings/guide/guideChapters';
import { searchHelp } from './searchHelp';

type ReleaseParams = {
  readonly version: string;
  readonly markdown: string;
};

const release = ({ version, markdown }: ReleaseParams): ReleaseEntry => ({
  version,
  shape: 'markdown',
  lead: null,
  oneWayFrom: null,
  sections: { new: [], improved: [], fixed: [] },
  markdown,
  publishedAt: null,
});

describe('searchHelp', () => {
  it('returns nothing for an empty query', () => {
    expect(searchHelp({ chapters: GUIDE_CHAPTERS, releases: [], query: '  ' })).toEqual([]);
  });

  it('lists guide hits first, then releases', () => {
    const hits = searchHelp({
      chapters: GUIDE_CHAPTERS,
      releases: [release({ version: '0.30.0', markdown: 'search or run for Harborline' })],
      query: 'search or run',
    });
    const kinds = hits.map((hit) => hit.kind);

    expect(kinds).toContain('guide');
    expect(kinds).toContain('release');
    expect(kinds.lastIndexOf('guide')).toBeLessThan(kinds.indexOf('release'));
  });

  it('ranks a guide hit whose title matches before one that only mentions the word', () => {
    const hits = searchHelp({ chapters: GUIDE_CHAPTERS, releases: [], query: 'search or run' });
    const guide = hits.flatMap((hit) => (hit.kind === 'guide' ? [hit.hit] : []));
    const firstTitleMatch = guide.findIndex((hit) =>
      (hit.term ?? hit.chapterTitle).toLowerCase().includes('search or run'),
    );
    const firstBodyOnly = guide.findIndex(
      (hit) => !(hit.term ?? hit.chapterTitle).toLowerCase().includes('search or run'),
    );

    expect(firstTitleMatch).toBe(0);
    expect(firstBodyOnly === -1 || firstBodyOnly > firstTitleMatch).toBe(true);
  });

  it('carries a one line excerpt on every guide hit', () => {
    const hits = searchHelp({ chapters: GUIDE_CHAPTERS, releases: [], query: 'search or run' });
    const guide = hits.flatMap((hit) => (hit.kind === 'guide' ? [hit.hit] : []));

    expect(guide.length).toBeGreaterThan(0);
    expect(guide.every((hit) => hit.excerpt !== '')).toBe(true);
  });

  it('gives every hit its own key', () => {
    const hits = searchHelp({ chapters: GUIDE_CHAPTERS, releases: [], query: 'session' });

    expect(new Set(hits.map((hit) => hit.key)).size).toBe(hits.length);
  });

  it.each([
    { query: 'permission', term: 'Forbid something' },
    { query: 'forbid', term: 'Forbid something' },
    { query: 'secret', term: 'Secrets and trust' },
    { query: 'trusted', term: 'Secrets and trust' },
    { query: 'about you', term: 'About you' },
  ])('finds $term in the Guide for "$query"', ({ query, term }) => {
    const terms = searchHelp({ chapters: GUIDE_CHAPTERS, releases: [], query }).flatMap((hit) =>
      hit.kind === 'guide' ? [hit.hit.term] : [],
    );

    expect(terms).toContain(term);
  });

  it.each(['git push', 'stop pushing'])('answers "%s" with how far a run goes', (query) => {
    const [first] = searchHelp({ chapters: GUIDE_CHAPTERS, releases: [], query });

    expect(first?.kind === 'guide' ? first.hit.term : null).toBe('How far it goes');
  });
});
