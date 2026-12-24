import { useCallback } from 'react';
import type { AutoSceneData } from '../../u24/autoSceneSeed';
import { BOX_STATE, runBoxSceneOf, type RunBox } from './runBoxSceneOf';
import { RunPageScene } from './RunPageScene';

type Props = {
  readonly box: RunBox;
  readonly paneWidth?: 1200 | 420;
  readonly theme?: 'dark' | 'light';
};

type ExtendParams = {
  readonly scene: AutoSceneData;
};

export const RunBoxScene = ({ box, paneWidth = 1200, theme = 'dark' }: Props) => {
  const extend = useCallback(({ scene }: ExtendParams) => runBoxSceneOf({ scene, box }), [box]);
  return (
    <RunPageScene state={BOX_STATE[box]} theme={theme} extend={extend} paneWidth={paneWidth} />
  );
};
