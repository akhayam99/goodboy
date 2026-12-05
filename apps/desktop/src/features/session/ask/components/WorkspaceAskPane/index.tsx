import { useState } from 'react';
import { Button, DrawerFrame } from '@goodboy/ui';
import type { ChatId, WorkspaceId } from '@goodboy/types';
import { AgentComposer, type AgentMessage } from '../../../../../shared/components/AgentComposer';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { useAppStore } from '../../../../../store';
import { NAMES } from '../../../../../shared/utils/names';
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
  const openStudio = useAppStore((state) => state.openStudio);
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
      page={{
        label: NAMES.openFullPage,
        tooltip: 'Open this conversation in Chat',
        onOpen: () => openStudio({ studio: { kind: 'chat', chatId: started } }),
      }}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3 px-2">
        <AgentComposer
          label="Ask about the workspace"
          placeholder="Ask about the workspace. It becomes a chat."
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
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => openStudio({ studio: { kind: 'chat', chatId: started } })}
            >
              Open in Chat
            </Button>
            <p className="text-meta text-faint-foreground">Started in Chat. The answer is there.</p>
          </div>
        )}
      </div>
    </DrawerFrame>
  );
};
