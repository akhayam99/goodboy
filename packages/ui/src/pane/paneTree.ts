export type PaneLeaf = {
  readonly kind: 'leaf';
  readonly id: string;
};

export type PaneAxis = 'row' | 'column';

export type PaneSplit = {
  readonly kind: 'split';
  readonly axis: PaneAxis;
  readonly weights: ReadonlyArray<number>;
  readonly children: ReadonlyArray<PaneNode>;
};

export type PaneNode = PaneLeaf | PaneSplit;

export type PaneSide = 'left' | 'right' | 'top' | 'bottom';

export type PanePath = ReadonlyArray<number>;

export type PaneRect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};
