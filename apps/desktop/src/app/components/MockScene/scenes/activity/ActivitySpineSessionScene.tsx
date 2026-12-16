import { useCallback } from 'react';
import { useSceneClicks } from '../audit/useSceneClicks';
import { seedC07 } from '../u25/c07/c07AutoSeed';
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
  const seedRuns = useCallback(() => seedC07({ state, place: 'session' }), [state]);
  return <ActivityRunScene isLogShown seedRuns={seedRuns} />;
};
