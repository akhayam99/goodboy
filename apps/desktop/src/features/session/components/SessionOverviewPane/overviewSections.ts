export const OVERVIEW_SECTIONS = [
  'needs-you',
  'now',
  'next',
  'branches',
  'folders',
  'comments',
  'activity',
] as const;

export type OverviewSection = (typeof OVERVIEW_SECTIONS)[number];
