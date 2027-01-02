import { paneMinWidthOf, type PaneNode } from '@goodboy/ui';
import { dockFrameProbe, shellFrameOf } from '@goodboy/ui/dock-frame';

type Params = {
  readonly tree: PaneNode;
  readonly width: number;
  readonly height: number;
  readonly without?: string;
};

export const stagePageWidthOf = ({ tree, width, height, without }: Params): number => {
  const answer = dockFrameProbe.frameOf({ pageMinWidth: paneMinWidthOf({ tree }), without });
  return answer === null
    ? width
    : (shellFrameOf({
        grid: answer.grid,
        boxes: answer.next.boxes,
        page: { rect: { x: 0, y: 0, width, height }, now: answer.now, next: answer.next },
      }).page?.width ?? width);
};
