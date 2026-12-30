import { Chip, ICON_SIZE } from '@goodboy/ui';
import { Clock } from '@goodboy/ui/icons';
import type { TeamState } from '../view/teamStateOf';

type Props = {
  readonly state: TeamState | null;
};

export const TeamStateChip = ({ state }: Props) => {
  if (state === null) {
    return null;
  }
  return state.kind === 'waiting' ? (
    <Chip tone="info" label={state.word} />
  ) : (
    <Chip tone="warning" label={state.word} icon={<Clock size={ICON_SIZE.mark} aria-hidden />} />
  );
};
