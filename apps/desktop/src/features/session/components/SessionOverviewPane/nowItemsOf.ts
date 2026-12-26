import type { NowModel, NowRow, NowWait } from '../../central/now/nowRowsOf';

export type NowItem =
  | { readonly kind: 'row'; readonly id: string; readonly row: NowRow }
  | { readonly kind: 'wait'; readonly id: string; readonly wait: NowWait };

type Params = {
  readonly model: NowModel;
};

export const nowItemsOf = ({ model }: Params): ReadonlyArray<NowItem> => [
  ...model.waits.map((wait): NowItem => ({ kind: 'wait', id: `wait:${wait.agentId}`, wait })),
  ...model.rows.map((row): NowItem => ({ kind: 'row', id: `row:${row.agentId}`, row })),
];
