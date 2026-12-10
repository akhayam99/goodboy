import type { PaneSide } from '@goodboy/ui';

type Params = {
  readonly place: PaneSide;
};

const WORDS = {
  left: 'open on the left',
  right: 'open on the right',
  top: 'open above',
  bottom: 'open below',
} as const satisfies Record<PaneSide, string>;

export const stagePlaceWordsOf = ({ place }: Params): string => WORDS[place];
