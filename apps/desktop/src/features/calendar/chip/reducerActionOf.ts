import type { ChipAction, ReducerAction } from './callChipTypes';

type Params = {
  readonly action: ChipAction;
};

export const reducerActionOf = ({ action }: Params): ReducerAction | null => {
  if (
    action.kind === 'join' ||
    action.kind === 'snooze' ||
    action.kind === 'hide' ||
    action.kind === 'return' ||
    action.kind === 'not-now' ||
    action.kind === 'joined' ||
    action.kind === 'open'
  ) {
    return action;
  }
  return null;
};
