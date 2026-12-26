import { PrpageFrameScene } from './PrpageFrameScene';

export const U24_PRPAGE_FRAME_SCENES = {
  'branch-open': () => <PrpageFrameScene variant="merge-methods" />,
  'branch-merged': () => <PrpageFrameScene variant="merged" />,
};
