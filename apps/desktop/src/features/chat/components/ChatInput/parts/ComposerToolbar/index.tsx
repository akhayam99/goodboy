import type { ChangeEvent, RefObject } from 'react';
import type { AgentId, Session } from '@goodboy/types';
import { autoTreeOfAgent } from '../../../../../auto/autoTreeOfAgent';
import { LevelSetting } from '../../../../../auto/level/LevelSetting';
import { ComposerSpend } from '../../../../../auto/spend/ComposerSpend';
import type { AutoTreeView } from '../../../../../../store/slices/auto-view/state';
import { SessionModePicker } from '../../../../../permissions/components/SessionModePicker';
import { ATTACHMENT_ACCEPT } from '../../../../attachment-kinds';
import { ATTACHMENT_LIMIT } from '../../../../../attachments/pendingAttachment';
import { ComposerAttachmentCount } from '../../../../../../shared/components/ComposerSurface/ComposerAttachmentCount';
import { ComposerFooter } from '../../../../../../shared/components/ComposerSurface/ComposerFooter';
import type { useTurnRouting } from '../../../../../../shared/hooks/useTurnRouting';
import type { ConversationStop } from '../../../../../../shared/types/conversationStop';
import { ComposerPlusMenu } from '../ComposerPlusMenu';
import { ComposerRoutingPicker } from '../../../../ComposerRoutingPicker';
import { SendControl } from '../SendControl';
import { useIsTurnRead } from '../../hooks/useIsTurnRead';

type Props = {
  readonly session: Session;
  readonly routing: ReturnType<typeof useTurnRouting>;
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly isBlocked: boolean;
  readonly agentId: AgentId | null;
  readonly attachmentCount: number;
  readonly fileInputRef: RefObject<HTMLInputElement | null>;
  readonly onFileInputChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onInsertPrefix: (symbol: string) => void;
  readonly isRunning: boolean;
  readonly canSend: boolean;
  readonly isDenying: boolean;
  readonly sendDisabledTitle: string | undefined;
  readonly onSend: () => void;
  readonly stop: ConversationStop | null;
  readonly isStopArmed: boolean;
};

export const ComposerToolbar = ({
  session,
  routing,
  views,
  isBlocked,
  agentId,
  attachmentCount,
  fileInputRef,
  onFileInputChange,
  onInsertPrefix,
  isRunning,
  canSend,
  isDenying,
  sendDisabledTitle,
  onSend,
  stop,
  isStopArmed,
}: Props) => {
  const autoTree = agentId === null ? null : autoTreeOfAgent({ views, agentId });
  const isTurnRead = useIsTurnRead({ sessionId: session.id, agentId });
  return (
    <div data-composer-toolbar="" className="@container min-w-0">
      <ComposerFooter
        start={
          <>
            <ComposerPlusMenu
              disabled={isBlocked}
              onAttachFiles={() => fileInputRef.current?.click()}
              onInsertPrefix={onInsertPrefix}
              figmaSessionId={session.id}
              {...(autoTree?.kind === 'root' && {
                images: { sessionId: session.id, view: autoTree.view },
              })}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept={ATTACHMENT_ACCEPT}
              multiple
              aria-label="Attach files"
              tabIndex={-1}
              className="hidden"
              onChange={onFileInputChange}
            />
            {autoTree?.kind === 'root' ? (
              <LevelSetting sessionId={session.id} workspaceId={session.workspaceId} />
            ) : null}
            {autoTree === null || autoTree.kind === 'root' ? (
              <SessionModePicker
                session={session}
                activeProvider={routing.effectiveProvider}
                hasLead={views.length > 0}
                isLead={autoTree !== null}
              />
            ) : null}
            {agentId === null ? null : (
              <ComposerSpend key={agentId} session={session} agentId={agentId} tree={autoTree} />
            )}
            <ComposerAttachmentCount
              count={attachmentCount}
              limit={ATTACHMENT_LIMIT}
              noun="files"
            />
          </>
        }
        end={
          <>
            <ComposerRoutingPicker routing={routing} />
            <SendControl
              isTurnRead={isTurnRead}
              isRunning={isRunning}
              canSend={canSend}
              isDenying={isDenying}
              sendDisabledTitle={sendDisabledTitle}
              onSend={onSend}
              stop={stop}
              isStopArmed={isStopArmed}
            />
          </>
        }
      />
    </div>
  );
};
