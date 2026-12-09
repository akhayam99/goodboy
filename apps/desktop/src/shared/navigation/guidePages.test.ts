// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { GUIDE_CHAPTERS } from '../../features/settings/components/GuideStudio/guideChapters';
import { GUIDE_PAGES } from './guidePages';

describe('the page guide map', () => {
  it.each(Object.entries(GUIDE_PAGES))('%s opens a Guide chapter that exists', (_page, entry) => {
    expect(GUIDE_CHAPTERS.some((chapter) => chapter.id === entry.chapterId)).toBe(true);
  });
});
