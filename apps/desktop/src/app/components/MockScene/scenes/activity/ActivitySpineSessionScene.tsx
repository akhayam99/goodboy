import { useCallback } from 'react';
import { useSceneClicks } from '../audit/useSceneClicks';
import { SESSION, seedActivityRunScene } from '../activityRunSeed';
import { seedActivityAutoRun } from './seedActivityAutoRun';
import { seedEntryReads } from '../seedEntryReads';
import type { AutoSceneState } from '../u24/autoSceneSeed';
import { ActivityRunScene } from '../ActivityRunScene';

type Props = {
  readonly state: AutoSceneState;
  readonly clicks?: ReadonlyArray<string>;
};

const NO_CLICKS: ReadonlyArray<string> = [];

export const ActivitySpineSessionScene = ({ state, clicks = NO_CLICKS }: Props) => {
  useSceneClicks({
    isReady: true,
    labels: clicks,
    selector: 'button',
    match: 'prefix',
    intervalMs: 400,
  });
  const seedRuns = useCallback(() => {
    seedActivityRunScene();
    seedActivityAutoRun({ sessionId: SESSION.id, variant: state === 'done' ? 'long' : 'tree' });
    seedEntryReads();
  }, [state]);
  return <ActivityRunScene isLogShown seedRuns={seedRuns} />;
};
