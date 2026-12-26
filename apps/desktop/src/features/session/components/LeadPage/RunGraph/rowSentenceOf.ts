import { plainTextOf } from '../../../../auto/chat/plainTextOf';
import { shortPathsOf } from '../../../../auto/chat/shortPathsOf';
import { withFullStopOf } from '../../../../auto/chat/withFullStopOf';
import type { RunGraphRow } from '../../../../auto/graph/runGraphTypes';

type Params = {
  readonly row: Pick<RunGraphRow, 'kind' | 'refusal' | 'stateWord' | 'story'>;
};

export const rowSentenceOf = ({ row }: Params): string | null => {
  const said =
    row.kind === 'refusal'
      ? (row.refusal?.reason ?? null)
      : row.story.firstLine === row.stateWord
        ? null
        : row.story.firstLine;
  const text = plainTextOf({ text: said });
  return text === null ? null : withFullStopOf({ text: shortPathsOf({ text }) });
};
