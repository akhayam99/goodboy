import { Disclosure } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import type { TopicGroup } from '../../thread/topicGroupsOf';
import { EarlierRow } from './EarlierRow';

type Props = {
  readonly group: TopicGroup;
  readonly label: string;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly ports: VoicePorts;
};

export const EarlierTopic = ({ group, label, isOpen, onToggle, ports }: Props) => (
  <li data-voice-topic-divider={group.isLive ? 'live' : 'past'} className="flex min-w-0 flex-col">
    <Disclosure
      label={<span className="min-w-0 truncate text-meta text-muted-foreground">{label}</span>}
      isOpen={isOpen}
      onToggle={onToggle}
    >
      <ul className="flex min-w-0 flex-col">
        {group.entries.map((entry) => (
          <EarlierRow key={entry.id} entry={entry} ports={ports} />
        ))}
      </ul>
    </Disclosure>
  </li>
);
