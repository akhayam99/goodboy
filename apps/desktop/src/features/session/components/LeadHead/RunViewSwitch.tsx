import { SegmentedTabs } from '@goodboy/ui';

type RunViewValue = 'chat' | 'agents';

type Props = {
  readonly isAgents: boolean;
  readonly onChat: () => void;
  readonly onAgents: () => void;
};

const OPTIONS = [
  { value: 'chat', label: 'Chat' },
  { value: 'agents', label: 'Agents' },
] as const satisfies ReadonlyArray<{ readonly value: RunViewValue; readonly label: string }>;

export const RunViewSwitch = ({ isAgents, onChat, onAgents }: Props) => (
  <SegmentedTabs<RunViewValue>
    ariaLabel="Run view"
    size="xs"
    options={OPTIONS}
    value={isAgents ? 'agents' : 'chat'}
    onChange={(value) => (value === 'agents' ? onAgents() : onChat())}
  />
);
