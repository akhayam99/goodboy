import { Chip } from '@goodboy/ui';

type Props = {
  readonly agentLabel: string;
  readonly runTitle: string;
  readonly onClear: () => void;
};

export const ActivityFocusChip = ({ agentLabel, runTitle, onClear }: Props) => (
  <Chip
    tone="neutral"
    label={`Everything ${agentLabel} did in ${runTitle}`}
    removeLabel="Clear the agent focus"
    onRemove={onClear}
  />
);
