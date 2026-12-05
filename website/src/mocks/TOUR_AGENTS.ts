import type { TourAgent } from './TourAgent';

export const TOUR_AGENTS: readonly TourAgent[] = [
  { kind: 'planner', role: 'Planner', model: 'Opus 5.5 High', note: 'Plan ready' },
  { kind: 'implementer', role: 'Implementer', model: 'GPT-6.2 Sol Medium', note: '6 files' },
  { kind: 'reviewer', role: 'Reviewer', model: 'Sonnet 5.5 High', note: 'Approved' },
];
