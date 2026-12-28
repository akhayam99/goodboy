import { useState } from 'react';
import { DrawerFrame } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ExperimentalChip } from '../../../../shared/components/ExperimentalChip';
import { PageGuideButton } from '../../../help/PageGuideButton';
import { ASSISTANT_NAME } from '../../ASSISTANT_NAME';
import { useAssistantInput } from '../../hooks/useAssistantInput';
import { useAssistantKeys } from '../../hooks/useAssistantKeys';
import { useListeningEscape } from '../../hooks/useListeningEscape';
import { useReplyEscape } from '../../hooks/useReplyEscape';
import { useSpokenIds } from '../../hooks/useSpokenIds';
import { useVoiceTurnIds } from '../../hooks/useVoiceTurnIds';
import { openChoiceTurnIdOf } from '../../openChoiceTurnIdOf';
import { planHereOf } from '../../planHereOf';
import { AssistantEmpty } from './AssistantEmpty';
import { AssistantInput } from './AssistantInput';
import { AssistantMenu } from './AssistantMenu';
import { AssistantThread } from './AssistantThread';
import { HeardLine } from './HeardLine';
import { ListenLine } from './ListenLine';
import { MicNotice } from './MicNotice';
import { NewTopicButton } from './NewTopicButton';
import { ReadingColumn } from './ReadingColumn';
import { ReplyVoiceButton } from './ReplyVoiceButton';
import { WidenButton } from './WidenButton';
import { ReplyNoteLine } from '../ReplyNoteLine';
import { WatchCount } from '../Watches/WatchCount';
import { WatchList } from '../Watches/WatchList';

type Props = {
  readonly onClose: () => void;
};

export const AssistantPane = ({ onClose }: Props) => {
  const input = useAssistantInput();
  const [isWatchesOpen, setWatchesOpen] = useState(false);
  const watchWorkspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));
  const plan = useAppStore((state) => planHereOf({ state }));
  const hasTurns = useVoiceTurnIds().length > 0;
  const hasSpoken = useSpokenIds().length > 0;
  useListeningEscape();
  useReplyEscape();
  const mic = useAppStore((state) => state.voiceMic);
  const isLive = useAppStore(
    (state) => state.voiceMic === 'listening' || state.voiceHeard?.verdict === 'working',
  );
  const isWide = useAppStore((state) => state.maximizedDock === 'assistant');
  const openChoiceTurnId = useAppStore((state) => openChoiceTurnIdOf({ state }));
  useAssistantKeys({ plan, openChoiceTurnId, ports: input.ports });

  const composer = (
    <ReadingColumn isWide={isWide}>
      <AssistantInput input={input} />
    </ReadingColumn>
  );

  return (
    <DrawerFrame
      isDock
      title={ASSISTANT_NAME}
      titleContent={
        <span className="flex min-w-0 items-center gap-default">
          <h2 className="truncate">{ASSISTANT_NAME}</h2>
          <ExperimentalChip />
        </span>
      }
      icon={CONCEPT_ICONS.voice}
      onClose={onClose}
      action={
        <>
          <WatchCount
            workspaceId={watchWorkspaceId}
            isOpen={isWatchesOpen}
            onToggle={() => setWatchesOpen((isOpen) => !isOpen)}
          />
          <NewTopicButton />
          <ReplyVoiceButton />
          <WidenButton />
          <PageGuideButton />
        </>
      }
      menu={<AssistantMenu />}
      dock={composer}
    >
      <ReadingColumn isWide={isWide}>
        <div className="flex min-w-0 flex-col gap-section">
          <MicNotice mic={mic} />
          {isWatchesOpen ? <WatchList workspaceId={watchWorkspaceId} /> : null}
          {hasTurns || isLive || hasSpoken ? (
            <AssistantThread ports={input.ports} />
          ) : (
            <AssistantEmpty onExample={input.fill} />
          )}
          <HeardLine ports={input.ports} />
          <ReplyNoteLine />
          <ListenLine />
        </div>
      </ReadingColumn>
    </DrawerFrame>
  );
};
