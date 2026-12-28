export type ListGridColumn = {
  readonly key: string;
  readonly width: number | 'fill';
  readonly align?: 'start' | 'end';
  readonly isNumeric?: boolean;
  readonly isTitle?: boolean;
  readonly tone?: 'label' | 'secondary' | 'hint';
  readonly shouldHideWhenEmpty?: boolean;
  readonly isShrinkable?: boolean;
  readonly isFitted?: boolean;
  readonly fillFloor?: number;
  readonly canSpanEmpty?: boolean;
  readonly hideBelow?: number;
  readonly yieldsTo?: string;
};

type Params = {
  readonly columns: ReadonlyArray<ListGridColumn>;
  readonly hiddenKeys?: ReadonlySet<string>;
};

type TrackParams = {
  readonly column: ListGridColumn;
};

const FILL_FLOOR_SHARE = '36%';

const FITTED_CAP_SHARE = '12%';

const trackOf = ({ column }: TrackParams): string => {
  if (column.width === 'fill') {
    return column.fillFloor === undefined
      ? 'minmax(0,1fr)'
      : `minmax(min(${column.fillFloor}px,${FILL_FLOOR_SHARE}),1fr)`;
  }
  if (column.isFitted === true) {
    return `fit-content(min(${column.width}px,${FITTED_CAP_SHARE}))`;
  }
  return column.isShrinkable === true ? `minmax(0,${column.width}px)` : `${column.width}px`;
};

export const listGridTemplate = ({ columns, hiddenKeys }: Params): string =>
  columns
    .filter((column) => hiddenKeys === undefined || !hiddenKeys.has(column.key))
    .map((column) => trackOf({ column }))
    .join(' ');
