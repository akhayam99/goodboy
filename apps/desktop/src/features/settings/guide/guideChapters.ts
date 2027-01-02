import type { GuideLink } from './guideTarget';
import { PLACE_CHAPTERS } from './placeChapters';
import { REFERENCE_CHAPTERS } from './referenceChapters';
import { START_CHAPTERS } from './startChapters';
import { WORK_CHAPTERS } from './workChapters';
import type { RailPlaceId } from '../../../shared/navigation/destinations';
import { offeredOnly } from '../../../shared/platform/offeredOnly';
import type { SystemThing } from '../../../shared/platform/offers';

export type GuideGroup = 'start' | 'places' | 'daily' | 'reference';

export type GuideExtra = 'stages' | 'listens' | 'legend';

type GuidePoint = {
  readonly term: string;
  readonly desc: string;
  readonly needs?: SystemThing;
};

export type GuideChapter = {
  readonly id: string;
  readonly group: GuideGroup;
  readonly place?: RailPlaceId;
  readonly title: string;
  readonly lead: string;
  readonly points: ReadonlyArray<GuidePoint>;
  readonly links: ReadonlyArray<GuideLink>;
  readonly extra?: GuideExtra;
  readonly needs?: SystemThing;
};

export const GUIDE_GROUP_ORDER: ReadonlyArray<GuideGroup> = [
  'start',
  'places',
  'daily',
  'reference',
];

export const GUIDE_GROUP_LABEL: Readonly<Record<GuideGroup, string>> = {
  start: 'Start here',
  places: 'Pages',
  daily: 'Working',
  reference: 'Reference',
};

const EVERY_CHAPTER: ReadonlyArray<GuideChapter> = [
  ...START_CHAPTERS,
  ...PLACE_CHAPTERS,
  ...WORK_CHAPTERS,
  ...REFERENCE_CHAPTERS,
];

export const GUIDE_CHAPTERS: ReadonlyArray<GuideChapter> = offeredOnly({
  entries: EVERY_CHAPTER,
}).map((chapter) => ({ ...chapter, points: offeredOnly({ entries: chapter.points }) }));
