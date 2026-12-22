import type { VoiceTurnEntry } from '../../store/slices/voice/state';

type Params = {
  readonly entry: VoiceTurnEntry;
};

export const canRepeatTurnOf = ({ entry }: Params): boolean =>
  (entry.status === 'failed' || entry.status === 'cancelled' || entry.status === 'stopped') &&
  !entry.steps.some((step) => step.status === 'done');
