import type { VoiceTurnItem } from '@goodboy/types';
import type { VoiceTurnEntry } from '../../store/slices/voice/state';

type Params = {
  readonly turn: VoiceTurnEntry;
};

export const turnItemsOf = ({ turn }: Params): ReadonlyArray<VoiceTurnItem> => {
  if (turn.items.length > 0) {
    return turn.items;
  }
  const actions: ReadonlyArray<VoiceTurnItem> = turn.steps.map((step) => ({
    kind: 'action',
    stepIndex: step.index,
  }));
  const isOver = turn.status !== 'running';
  const end: ReadonlyArray<VoiceTurnItem> =
    isOver && turn.outcome !== '' ? [{ kind: 'end', text: turn.outcome }] : [];
  return [...actions, ...end];
};
