import { useState } from 'react';
import { DrawerFrame } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { PageGuideButton } from '../../../help/PageGuideButton';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { useAssistantInput } from '../../hooks/useAssistantInput';
import { useAssistantKeys } from '../../hooks/useAssistantKeys';
import { useVoiceTurnIds } from '../../hooks/useVoiceTurnIds';
import { openChoiceOf } from '../../openChoiceOf';
import { placeLabelOf } from '../../placeLabelOf';
import { AssistantEmpty } from './AssistantEmpty';
import { AssistantInput } from './AssistantInput';
import { AssistantThread } from './AssistantThread';
import { WatchCount } from '../Watches/WatchCount';
import { WatchList } from '../Watches/WatchList';

type Props = {
  readonly onClose: () => void;
};

export const AssistantPane = ({ onClose }: Props) => {
  const input = useAssistantInput();
  const [isWatchesOpen, setWatchesOpen] = useState(false);
  const watchWorkspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  const scope = useAppStore((state) => placeLabelOf({ state }));
  const plan = useAppStore((state) => state.voicePlan);
  const hasTurns = useVoiceTurnIds().length > 0;
  const isLive = useAppStore((state) => state.voiceMic === 'listening');
  const openChoiceTurnId = useAppStore((state) => {
    const id = state.voiceTurnIds[0];
    const latest = id === undefined ? undefined : state.voiceTurns[id];
    return latest !== undefined && openChoiceOf({ items: latest.items }) !== null
      ? latest.id
      : null;
  });
  useAssistantKeys({ plan, openChoiceTurnId, ports: input.ports });

  const composer = <AssistantInput input={input} />;

  return (
    <DrawerFrame
      isDock
      title={ASSISTANT_NAME}
      icon={CONCEPT_ICONS.voice}
      count={scope}
      onClose={onClose}
      action={
        <>
          <WatchCount
            workspaceId={watchWorkspaceId}
            isOpen={isWatchesOpen}
            onToggle={() => setWatchesOpen((isOpen) => !isOpen)}
          />
          <PageGuideButton />
        </>
      }
      dock={composer}
    >
      {isWatchesOpen ? <WatchList workspaceId={watchWorkspaceId} /> : null}
      {hasTurns || isLive ? (
        <AssistantThread ports={input.ports} />
      ) : (
        <AssistantEmpty commands={input.ports.commands} onExample={input.fill} />
      )}
    </DrawerFrame>
  );
};
