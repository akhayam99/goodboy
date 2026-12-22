import type { LayoutFrame } from './LayoutFrame';

type Params = {
  readonly root: HTMLElement;
};

type ListParams = {
  readonly root: HTMLElement;
  readonly selector: string;
};

type TrackParams = {
  readonly id: string;
  readonly element: HTMLElement;
  readonly anchor: HTMLElement;
  readonly isBottom: boolean;
};

const elementsOf = ({ root, selector }: ListParams): ReadonlyArray<HTMLElement> =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));

const trackOf = ({ id, element, anchor, isBottom }: TrackParams): LayoutFrame => ({
  id,
  element,
  anchor,
  isAnchoredRight: !isBottom,
  isAnchoredBottom: isBottom,
  isTrack: true,
  isFlex: false,
});

export const dockLayoutFramesOf = ({ root }: Params): ReadonlyArray<LayoutFrame> => {
  const aside = root.querySelector<HTMLElement>(':scope > aside');
  const foot = root.querySelector<HTMLElement>('[data-dock-foot]');
  return [
    ...(aside === null
      ? []
      : [trackOf({ id: 'aside', element: aside, anchor: root, isBottom: false })]),
    ...(foot === null
      ? []
      : [trackOf({ id: 'foot', element: foot, anchor: root, isBottom: true })]),
    ...(aside === null
      ? []
      : elementsOf({ root: aside, selector: '[data-dock-pane]' }).map((element): LayoutFrame => ({
          id: `pane:${element.dataset.dockPane ?? ''}`,
          element,
          anchor: aside,
          isAnchoredRight: true,
          isAnchoredBottom: false,
          isTrack: false,
          isFlex: false,
        }))),
    ...(foot === null
      ? []
      : elementsOf({ root: foot, selector: '[data-dock-bottom-pane]' }).map(
          (element): LayoutFrame => ({
            id: `bottom:${element.dataset.dockBottomPane ?? ''}`,
            element,
            anchor: foot,
            isAnchoredRight: false,
            isAnchoredBottom: false,
            isTrack: false,
            isFlex: true,
          }),
        )),
  ];
};
