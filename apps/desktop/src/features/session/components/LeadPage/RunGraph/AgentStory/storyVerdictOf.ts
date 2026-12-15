import type { RunGraphRow } from '../../../../../auto/graph/runGraphTypes';

type Params = {
  readonly row: RunGraphRow;
};

export type StoryVerdict = Readonly<{
  word: string;
  className: string;
}>;

const OK: StoryVerdict = { word: 'Ok', className: 'text-success' };
const NOT_OK: StoryVerdict = { word: 'Not ok', className: 'text-danger' };
const ASKS: StoryVerdict = { word: 'Needs you', className: 'text-warning' };
const REFUSED: StoryVerdict = { word: 'Refused', className: 'text-danger' };

export const storyVerdictOf = ({ row }: Params): StoryVerdict | null => {
  if (row.kind === 'refusal') {
    return REFUSED;
  }
  if (row.stateKey === 'needs_you') {
    return ASKS;
  }
  switch (row.story.verdict) {
    case 'ok':
      return OK;
    case 'not_ok':
      return NOT_OK;
    case 'blocked':
    case null:
      return null;
    default: {
      const unreachable: never = row.story.verdict;
      return unreachable;
    }
  }
};
