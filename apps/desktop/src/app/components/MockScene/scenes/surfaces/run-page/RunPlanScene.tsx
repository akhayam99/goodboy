import { useCallback } from 'react';
import type { AutoSceneData } from '../../u24/autoSceneSeed';
import { RunPageScene } from './RunPageScene';
import { runPlanSceneOf, type RunPlan } from './runPlanSceneOf';

type Props = {
  readonly plan: RunPlan;
  readonly paneWidth?: 900 | 480;
  readonly theme?: 'dark' | 'light';
};

type ExtendParams = {
  readonly scene: AutoSceneData;
};

export const RunPlanScene = ({ plan, paneWidth, theme = 'dark' }: Props) => {
  const extend = useCallback(({ scene }: ExtendParams) => runPlanSceneOf({ scene, plan }), [plan]);
  return (
    <RunPageScene
      state="working"
      theme={theme}
      extend={extend}
      {...(paneWidth !== undefined && { paneWidth })}
    />
  );
};
