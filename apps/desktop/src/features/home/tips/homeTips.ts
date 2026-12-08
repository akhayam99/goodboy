import { NAMES } from '../../../shared/utils/names';

export type HomeTip = {
  readonly id: string;
  readonly text: string;
};

export type TipDismiss = {
  readonly tipId: string;
};

export const HOME_TIPS: ReadonlyArray<HomeTip> = [
  {
    id: 'hide',
    text: 'The eye hides a card. Undo brings it back.',
  },
  {
    id: 'ask',
    text: `${NAMES.askAgent} answers questions about the workspace. It is on the right rail.`,
  },
];
