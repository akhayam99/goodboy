import type { TeamWhy } from '../rows/teamRowTypes';

export const TEAM_WHY_WORDS = {
  named: 'Named you',
  answered: 'Replied to you',
  back: 'Back from Later',
  group: 'Named a group',
  direct: 'Wrote to you',
} as const satisfies Record<TeamWhy, string>;
