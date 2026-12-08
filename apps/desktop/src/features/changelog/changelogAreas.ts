const CHANGELOG_AREAS = [
  'sessions',
  'agents',
  'workflows',
  'review',
  'artifacts',
  'inbox',
  'providers',
  'integrations',
  'scripts',
  'storage',
  'settings',
  'app',
] as const;

export type ChangelogArea = (typeof CHANGELOG_AREAS)[number];

export const isChangelogArea = (value: string): value is ChangelogArea =>
  CHANGELOG_AREAS.some((area) => area === value);
