// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GUIDE_CHAPTERS } from './guideChapters';
import { searchChapters } from './searchChapters';

const hits = (query: string) =>
  searchChapters({ chapters: GUIDE_CHAPTERS, query }).map((hit) =>
    hit.term === null ? hit.chapterId : `${hit.chapterId}: ${hit.term}`,
  );

describe('searchChapters', () => {
  it('finds nothing for an empty query, so the rail shows the chapter list', () => {
    expect(hits('   ')).toEqual([]);
  });

  it('lists the chapter first, then its points, in Guide order', () => {
    const limit = hits('limit');
    expect(limit).toContain('words: Limit');
    expect(limit).toContain('providers: Limit');
    expect(limit.indexOf('providers: Limit')).toBeLessThan(limit.indexOf('words: Limit'));
  });

  it('matches every word anywhere in a point, ignoring case', () => {
    expect(hits('MOVE to the NEXT provider')).toEqual(['workspace-page: When one runs out']);
    expect(hits('ONTO another')).toEqual(['commits: Shape the history']);
  });

  it('finds a chapter by the screen it links to', () => {
    expect(hits('open branches')).toEqual(['commits']);
  });

  it('finds the rail, the tools and the rebase prompt by their names', () => {
    expect(hits('session pages')).toContain('shell: Session pages');
    expect(hits('resolve with the lead')).toEqual(['commits: A rebase conflict asks']);
  });

  it('names each hit once, with a key no other hit has', () => {
    const keys = searchChapters({ chapters: GUIDE_CHAPTERS, query: 'a' }).map((hit) => hit.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('returns nothing when a word matches no point', () => {
    expect(hits('reset kubernetes')).toEqual([]);
  });
});
