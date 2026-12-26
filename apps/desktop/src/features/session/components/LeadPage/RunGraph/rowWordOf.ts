import { tintClasses } from '@goodboy/ui';
import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { rowToneOf } from './rowToneOf';

type Params = {
  readonly row: Pick<RunGraphRow, 'stateKey' | 'stateWord' | 'story'>;
};

export type RowWord = Readonly<{
  text: string;
  className: string;
}>;

export const rowWordOf = ({ row }: Params): RowWord => ({
  text: row.stateKey === 'done' && row.story.verdict === 'not_ok' ? 'Not ok' : row.stateWord,
  className: tintClasses(rowToneOf({ row })).text,
});
