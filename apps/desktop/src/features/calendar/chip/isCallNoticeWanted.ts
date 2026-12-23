import type { ChipCall, ChipState } from './callChipTypes';

type Params = {
  readonly call: ChipCall;
  readonly chip: ChipState;
  readonly answered: ReadonlyArray<string>;
};

export const isCallNoticeWanted = ({ call, chip, answered }: Params): boolean => {
  const isJoined = chip.kind === 'offered' && chip.call.id === call.id && chip.isJoined;
  return !isJoined && !answered.includes(call.id);
};
