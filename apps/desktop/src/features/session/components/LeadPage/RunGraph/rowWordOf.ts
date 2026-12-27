import { tintClasses } from '@goodboy/ui';
import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { rowConditionOf } from '../../../work/rowConditionOf';
import { rowToneOf } from './rowToneOf';

type Params = {
  readonly row: Pick<
    RunGraphRow,
    'stateKey' | 'stateWord' | 'isSettled' | 'outcome' | 'closedAs' | 'story'
  >;
};

export type RowWord = Readonly<{
  text: string;
  className: string;
}>;

export const rowWordOf = ({ row }: Params): RowWord => ({
  text: row.stateKey === 'done' && rowConditionOf({ row }) === 'notOk' ? 'Not ok' : row.stateWord,
  className: tintClasses(rowToneOf({ row })).text,
});
