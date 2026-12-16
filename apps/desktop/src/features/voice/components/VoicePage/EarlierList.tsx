import { useState } from 'react';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import type { VoiceHistoryEntry } from '../../../../store/slices/voice/state';
import { useNow } from '../../../../shared/hooks/useNow';
import { NAMES } from '../../../../shared/utils/names';
import { topicGroupsOf } from '../../thread/topicGroupsOf';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';
import { EarlierRow } from './EarlierRow';
import { EarlierTopic } from './EarlierTopic';

type Props = {
  readonly entries: ReadonlyArray<VoiceHistoryEntry>;
  readonly ports: VoicePorts;
};

export const EarlierList = ({ entries, ports }: Props) => {
  const workspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  const live = useAppStore((state) => state.voiceThread);
  const topics = useAppStore((state) => state.voiceTopics);
  const now = useNow(60_000);
  const [opened, setOpened] = useState<string | null>(null);
  const groups = topicGroupsOf({ entries, topics, live, workspaceId, now });
  const openKey = opened ?? groups[0]?.key ?? null;
  return (
    <section aria-label={NAMES.earlierVoiceCommands} className="flex min-w-0 flex-col gap-tight">
      <h2 className="text-heading text-foreground">{NAMES.earlierVoiceCommands}</h2>
      <ul className="flex min-w-0 flex-col gap-tight">
        {groups.map((group) =>
          group.label === null ? (
            group.entries.map((entry) => <EarlierRow key={entry.id} entry={entry} ports={ports} />)
          ) : (
            <EarlierTopic
              key={group.key}
              group={group}
              label={group.label}
              isOpen={openKey === group.key}
              onToggle={() => setOpened(openKey === group.key ? '' : group.key)}
              ports={ports}
            />
          ),
        )}
      </ul>
    </section>
  );
};
