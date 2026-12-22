export type LayoutFrame = {
  readonly id: string;
  readonly element: HTMLElement;
  readonly anchor: HTMLElement;
  readonly isAnchoredRight: boolean;
  readonly isAnchoredBottom: boolean;
  readonly isTrack: boolean;
  readonly isFlex: boolean;
};
