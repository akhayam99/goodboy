import type { LayoutFrame } from '@goodboy/ui/layout-motion';

type Params = {
  readonly root: HTMLElement;
};

type FrameParams = {
  readonly element: HTMLElement;
  readonly id: string;
  readonly anchor: HTMLElement;
};

const stageFrameOf = ({ element, id, anchor }: FrameParams): LayoutFrame => ({
  id,
  element,
  anchor,
  isAnchoredRight: false,
  isAnchoredBottom: false,
  isTrack: false,
  isFlex: false,
});

export const stageLayoutFramesOf = ({ root }: Params): ReadonlyArray<LayoutFrame> => [
  ...Array.from(root.querySelectorAll<HTMLElement>('[data-pane-cell], [data-pane-solo]')).map(
    (element) =>
      stageFrameOf({
        element,
        anchor: root,
        id: `session:${element.dataset.paneCell ?? element.dataset.paneSolo ?? ''}`,
      }),
  ),
  ...Array.from(root.querySelectorAll<HTMLElement>('[data-pane-guest]')).map((element) =>
    stageFrameOf({ element, anchor: root, id: `tool:${element.dataset.paneGuest ?? ''}` }),
  ),
];
