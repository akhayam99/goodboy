import { joinFacts } from '../../../../shared/utils/joinFacts';
import type { NowRow } from './nowRowsOf';

type Params = {
  readonly row: Pick<NowRow, 'phrase' | 'place'>;
};

export const nowTextOf = ({ row }: Params): string => {
  const isNamed = row.place !== null && row.phrase.includes(row.place);
  return joinFacts({ facts: [row.phrase, isNamed ? null : row.place] });
};
