import { useState } from 'react';
import { Button, DrawerFrame } from '@goodboy/ui';
import type { ChatId, WorkspaceId } from '@goodboy/types';
import { DICTATION_TARGETS } from '../../../../../shared/dictation/dictationTargets';
import { AgentComposer, type AgentMessage } from '../../../../../shared/components/AgentComposer';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { PageGuideButton } from '../../../../../features/help/PageGuideButton';
import { useAppStore } from '../../../../../store';
import { restoreDraftOnFailedSend } from '../../../../../shared/utils/restoreDraftOnFailedSend';
import { useToolScope } from '../../../../../shared/hooks/useToolScope';
import type { ChatRouting } from '../../../../conversation/chatRouting';
import { useChatImagesOn } from '../../../../../store/hooks/useChatImagesOn';
import { useDefaultChatRouting } from '../../../../../store/hooks/useDefaultChatRouting';
import { AskRoutingPicker } from '../AskDrawer/AskRoutingPicker';
import { askInWorkspaceChat } from '../../askInWorkspaceChat';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onClose: () => void;
};

export const WorkspaceAskPane = ({ workspaceId, onClose }: Props) => {
  const [question, setQuestion] = useState('');
  const [picked, setPicked] = useState<ChatRouting | null>(null);
  const [started, setStarted] = useState<ChatId | null>(null);
  const navigate = useAppStore((state) => state.navigate);
  const scope = useToolScope({ sessionId: null });
  const isImagesOn = useChatImagesOn();
  const { routing: defaultRouting } = useDefaultChatRouting({ workspaceId });
  const routing = picked ?? defaultRouting;

  const send = async ({ text, attachments }: AgentMessage): Promise<boolean> => {
    const chatId = await askInWorkspaceChat({
      workspaceId,
      question: text,
      routing,
      attachments,
    });
    if (chatId === null) {
      return false;
    }
    setStarted(chatId);
    return true;
  };

  return (
    <DrawerFrame
      isDock
      title="Ask"
      icon={CONCEPT_ICONS.ask}
      count={scope}
      action={<PageGuideButton />}
      onClose={onClose}
    >
      <div className="flex flex-col gap-default px-2">
        <AgentComposer
          dictationTarget={DICTATION_TARGETS.askWorkspace}
          label="Ask about the workspace"
          placeholder="Ask about the workspace."
          text={question}
          onTextChange={setQuestion}
          onRestoreText={({ sent }) =>
            setQuestion((current) => restoreDraftOnFailedSend({ sent, current }))
          }
          attach="images"
          isAttachEnabled={isImagesOn}
          minRows={3}
          maxRows={8}
          model={
            <AskRoutingPicker
              ariaLabel="Model for this question"
              routing={routing}
              onChange={setPicked}
            />
          }
          onSend={send}
        />
        {started === null ? null : (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => navigate({ studio: { kind: 'chat', chatId: started } })}
          >
            Answer in Chat
          </Button>
        )}
      </div>
    </DrawerFrame>
  );
};
