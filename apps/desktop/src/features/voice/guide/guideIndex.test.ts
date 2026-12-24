// @vitest-environment node
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { GUIDE_CHAPTERS } from '../../settings/guide/guideChapters';
import { handleTableOf } from '../tools/handleTableOf';
import { lookGuide } from '../tools/look/lookGuide';
import { FEATURE_CHAPTERS } from './featureChapters';
import { guideIndexSlot } from './guideIndexSlot';
import { loadGuideIndex } from './loadGuideIndex';
import { searchGuide } from './searchGuide';

const FEATURE_DOCS = join(__dirname, '..', '..', '..', '..', '..', '..', 'docs', 'features');
const VOICE_SOURCES = join(__dirname, '..');
const CONTRIBUTOR_LINE = 'This part is for contributors';
const NOT_LOADED = { sections: [] };

const areas = readdirSync(FEATURE_DOCS)
  .filter((file) => file.endsWith('.md'))
  .map((file) => file.slice(0, -3));

const QUESTIONS: ReadonlyArray<readonly [string, string]> = [
  ['terminal password prompt', 'voice'],
  ['rebase conflict', 'commits'],
  ['reminder', 'calendar'],
  ['workflow steps', 'workflows'],
  ['add a project to the workspace', 'folders'],
  ['review comments fix', 'review'],
  ['provider limits cost', 'providers'],
];

describe('the guide the assistant reads', () => {
  it('opens a guide chapter that exists for every feature page', () => {
    expect(Object.keys(FEATURE_CHAPTERS).sort()).toEqual([...areas].sort());
    const known = new Set(GUIDE_CHAPTERS.map((chapter) => chapter.id));
    expect(Object.values(FEATURE_CHAPTERS).filter((id) => !known.has(id))).toEqual([]);
  });

  it('holds the guide chapters and every feature page, never the part for contributors', async () => {
    const index = await loadGuideIndex();

    expect(areas.length).toBeGreaterThan(20);
    for (const area of areas) {
      const title = /^# (.+)$/m.exec(readFileSync(join(FEATURE_DOCS, `${area}.md`), 'utf8'))?.[1];
      expect(index.sections.some((section) => section.page === title)).toBe(true);
    }
    for (const chapter of GUIDE_CHAPTERS) {
      expect(index.sections.some((section) => section.chapterId === chapter.id)).toBe(true);
    }
    expect(index.sections.filter((section) => section.text.includes(CONTRIBUTOR_LINE))).toEqual([]);
    expect(index.sections.filter((section) => section.text.includes('`'))).toEqual([]);
  });

  it.each(QUESTIONS)('finds "%s" on the page %s', async (query, chapterId) => {
    const index = await loadGuideIndex();

    const found = searchGuide({ sections: index.sections, query });

    expect(found.map((section) => section.chapterId)).toContain(chapterId);
  });

  it('gives each section short, with the handle of the page it opens', async () => {
    await loadGuideIndex();

    const data = lookGuide({ handles: handleTableOf(), query: 'rebase conflict' }) ?? NOT_LOADED;

    expect(data.sections.length).toBeGreaterThan(0);
    expect(data.sections.length).toBeLessThanOrEqual(3);
    for (const section of data.sections) {
      expect(section.opens).toMatch(/^g\d+$/);
      expect(section.page.startsWith('Guide: ')).toBe(true);
      expect(section.text.length).toBeLessThanOrEqual(600);
    }
    expect(JSON.stringify(data).length).toBeLessThan(3000);
  });

  it('says the guide has nothing when no section matches, and nothing at all when it is not loaded', async () => {
    await loadGuideIndex();
    expect(lookGuide({ handles: handleTableOf(), query: 'zzqqxx' })).toMatchObject({
      sections: [],
      concluded: 'Nothing in the guide',
    });

    const loaded = guideIndexSlot.index;
    guideIndexSlot.index = null;
    expect(lookGuide({ handles: handleTableOf(), query: 'rebase' })).toBeNull();
    guideIndexSlot.index = loaded;
  });

  it('is reached only through its loader, so it stays out of the first bundle', () => {
    const offenders = readdirSync(VOICE_SOURCES, { recursive: true })
      .map(String)
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
      .filter((file) =>
        readFileSync(join(VOICE_SOURCES, file), 'utf8')
          .split('\n')
          .some(
            (line) =>
              line.startsWith('import ') &&
              !line.startsWith('import type ') &&
              line.includes("/guideIndex'"),
          ),
      );

    expect(offenders).toEqual([]);
  });
});
