import { brandId, type IsoDateTime, type SessionEvent, type SessionEventId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { ActivityRunScene } from '../ActivityRunScene';
import { SESSION_ID, seedActivityRunScene } from '../activityRunSeed';

const CONSOLIDATIONS = 61;
const DAY_START_MS = Date.parse('2026-12-15T08:00:00.000Z');
const STEP_MS = 5 * 60_000;
const REASONS: ReadonlyArray<string> = [
  'the run finished',
  'a plan was approved',
  'the team changed',
  'a report was written',
  'the goal changed',
  'a review came back',
];

type EventParams = {
  readonly index: number;
};

const eventOf = ({ index }: EventParams): SessionEvent => {
  const at = brandId<IsoDateTime>({
    value: new Date(DAY_START_MS + index * STEP_MS).toISOString(),
  });
  return {
    id: brandId<SessionEventId>({ value: `mock-decisions-day-${index}` }),
    sessionId: SESSION_ID,
    kind: 'decisions_changed',
    payload: {
      consolidatedAfter: REASONS[index % REASONS.length] ?? 'the run finished',
      merged: 2,
    },
    createdAt: at,
  };
};

const seedRuns = () => {
  seedActivityRunScene();
  useAppStore.setState({
    sessionEvents: {
      [SESSION_ID]: Array.from({ length: CONSOLIDATIONS }, (_, index) => eventOf({ index })),
    },
  });
};

export const ActivityDecisionsDayScene = () => <ActivityRunScene isLogShown seedRuns={seedRuns} />;
