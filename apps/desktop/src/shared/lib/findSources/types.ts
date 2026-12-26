export type FindLine = {
  readonly id: string;
  readonly path: string;
  readonly spot: string;
  readonly text: string;
};

type LineParams = {
  readonly line: FindLine;
};

export type FindLookup = {
  readonly elementOf: (params: LineParams) => Element | null;
  readonly cardOf: (params: LineParams) => Element | null;
};

export type FindRead =
  | { readonly kind: 'reading' }
  | { readonly kind: 'read' | 'partial'; readonly lines: ReadonlyArray<FindLine> };

export type FindSource = {
  readonly root: () => HTMLElement | null;
  readonly read: () => FindRead;
  readonly lookup: () => FindLookup;
  readonly reveal: (params: LineParams) => void;
};
