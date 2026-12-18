import { levelGateOf, type AutoLevel } from '@goodboy/core/auto';
import { LEVEL_COPY } from '../../auto/level/levelCopy';
import type { StartStopsChoice } from '../contract/projections';
import type { StartKind, StartStops } from '../contract/vocabulary';

export const AUTO_LEVEL_OF_STOPS = {
  everyStep: 1,
  afterPlan: 3,
  never: 4,
} as const satisfies Record<StartStops, AutoLevel>;

type KindParams = {
  readonly startKind: StartKind;
};

export const hasStopsOf = ({ startKind }: KindParams): boolean => startKind !== 'agentScout';

type LevelParams = {
  readonly level: AutoLevel;
};

export const stopsOfAutoLevel = ({ level }: LevelParams): StartStops => {
  if (
    levelGateOf({ level, decision: { kind: 'permission', action: 'startJob', job: 'scout' } }) ===
    'ask'
  ) {
    return 'everyStep';
  }
  if (levelGateOf({ level, decision: { kind: 'permission', action: 'approvePlan' } }) === 'ask') {
    return 'afterPlan';
  }
  return 'never';
};

const STOPS_ORDER: ReadonlyArray<StartStops> = ['everyStep', 'afterPlan', 'never'];

export const START_STOPS_CHOICES: ReadonlyArray<StartStopsChoice> = STOPS_ORDER.map(
  (stops): StartStopsChoice => {
    const level = AUTO_LEVEL_OF_STOPS[stops];
    return { stops, label: `${level} ${LEVEL_COPY[level].name}`, promise: LEVEL_COPY[level].help };
  },
);
