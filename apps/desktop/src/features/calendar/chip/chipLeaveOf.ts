import type { ChipInput, ChipState } from './callChipTypes';

export const CHIP_LEAVE_MS = 5 * 60_000;

export type ChipLeave = Readonly<{
  at: number;
  input: ChipInput;
}>;

type Params = {
  readonly state: ChipState;
};

export const chipLeaveOf = ({ state }: Params): ChipLeave | null => {
  if (state.kind === 'offered') {
    return {
      at: state.offeredAt + CHIP_LEAVE_MS,
      input: { kind: 'lapsed', callId: state.call.id },
    };
  }
  if (state.kind === 'countdown') {
    return {
      at: Math.min(state.call.start + CHIP_LEAVE_MS, state.call.end),
      input: { kind: 'hide' },
    };
  }
  return null;
};
