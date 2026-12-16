import type { ComponentType } from 'react';
import { StageSplitScene } from './StageSplitScene';

export const STAGE_SPLIT_SCENES = {
  'stage-split-side': () => <StageSplitScene layout="side" theme="dark" />,
  'stage-split-side-light': () => <StageSplitScene layout="side" theme="light" />,
  'stage-split-stacked': () => <StageSplitScene layout="stacked" theme="dark" />,
  'stage-split-stacked-light': () => <StageSplitScene layout="stacked" theme="light" />,
  'stage-split-three': () => <StageSplitScene layout="three" theme="dark" />,
  'stage-split-three-light': () => <StageSplitScene layout="three" theme="light" />,
  'stage-split-drag': () => <StageSplitScene layout="drag" theme="dark" />,
  'stage-split-drag-light': () => <StageSplitScene layout="drag" theme="light" />,
  'stage-split-center': () => <StageSplitScene layout="center" theme="dark" />,
  'stage-split-center-light': () => <StageSplitScene layout="center" theme="light" />,
  'stage-drag-make-room-dark': () => <StageSplitScene layout="makeRoom" theme="dark" />,
  'stage-split-no-room': () => <StageSplitScene layout="noRoom" theme="dark" />,
  'stage-split-no-room-light': () => <StageSplitScene layout="noRoom" theme="light" />,
  'stage-split-narrow': () => <StageSplitScene layout="narrow" theme="dark" />,
  'stage-split-narrow-light': () => <StageSplitScene layout="narrow" theme="light" />,
  'stage-split-terminal-between': () => <StageSplitScene layout="guestBetween" theme="dark" />,
  'stage-split-terminal-between-light': () => (
    <StageSplitScene layout="guestBetween" theme="light" />
  ),
  'stage-split-cell-foot': () => <StageSplitScene layout="guestFoot" theme="dark" />,
  'stage-split-cell-foot-light': () => <StageSplitScene layout="guestFoot" theme="light" />,
  'stage-split-close': () => <StageSplitScene layout="close" theme="dark" />,
  'stage-split-close-light': () => <StageSplitScene layout="close" theme="light" />,
} satisfies Readonly<Record<string, ComponentType>>;
