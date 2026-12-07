import type { ChangeEvent, RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { AgentId, Session } from '@goodboy/types';
import { autoTreeOfAgent } from '../../../../../auto/autoTreeOfAgent';
import { LeadLimitSetting } from '../../../../../auto/chat/LeadLimitSetting';
import { LevelSetting } from '../../../../../auto/level/LevelSetting';
import type { AutoTreeView } from '../../../../../../store/slices/auto-view/state';
import { PermissionModePicker } from '../../../../../permissions/components/PermissionModePicker';
import { ATTACHMENT_ACCEPT } from '../../../../attachment-kinds';
import { ATTACHMENT_LIMIT } from '../../../../../attachments/pendingAttachment';
import { ComposerAttachmentCount } from '../../../../../../shared/components/ComposerSurface/ComposerAttachmentCount';
import { ComposerFooter } from '../../../../../../shared/components/ComposerSurface/ComposerFooter';
import { SettingLookContext } from '../../../../../../shared/components/SettingChip/settingLookContext';
import type { ComposerControlSlots } from '../../composerControlSlots';
import type { useTurnRouting } from '../../../../../../shared/hooks/useTurnRouting';
import { ComposerPlusMenu } from '../ComposerPlusMenu';
import { ComposerRoutingPicker } from '../../../../ComposerRoutingPicker';
import { SendControl } from '../SendControl';

type Props = {
  readonly session: Session;
  readonly routing: ReturnType<typeof useTurnRouting>;
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly isBlocked: boolean;
  readonly agentId: AgentId | null;
  readonly controlSlots?: ComposerControlSlots;
  readonly attachmentCount: number;
  readonly fileInputRef: RefObject<HTMLInputElement | null>;
  readonly onFileInputChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onInsertPrefix: (symbol: string) => void;
  readonly isRunning: boolean;
  readonly canSend: boolean;
  readonly isDenying: boolean;
  readonly sendDisabledTitle: string | undefined;
  readonly onSend: () => void;
  readonly onSendNow: () => void;
};

export const ComposerToolbar = ({
  session,
  routing,
  views,
  isBlocked,
  agentId,
  controlSlots,
  attachmentCount,
  fileInputRef,
  onFileInputChange,
  onInsertPrefix,
  isRunning,
  canSend,
  isDenying,
  sendDisabledTitle,
  onSend,
  onSendNow,
}: Props) => {
  const autoTree = agentId === null ? null : autoTreeOfAgent({ views, agentId });
  const asks =
    autoTree === null ? (
      <PermissionModePicker session={session} activeProvider={routing.effectiveProvider} />
    ) : null;
  const isInline = controlSlots === undefined;
  return (
    <div data-composer-toolbar="" className="@container min-w-0">
      <ComposerFooter
        start={
          <>
            <ComposerPlusMenu
              disabled={isBlocked}
              onAttachFiles={() => fileInputRef.current?.click()}
              onInsertPrefix={onInsertPrefix}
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
            {autoTree?.kind === 'root' && autoTree.view.budget !== null ? (
              <LeadLimitSetting
                session={session}
                treeId={autoTree.view.tree.id}
                facts={autoTree.view.budget}
              />
            ) : null}
            {isInline ? asks : null}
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
              isRunning={isRunning}
              canSend={canSend}
              isDenying={isDenying}
              sendDisabledTitle={sendDisabledTitle}
              onSend={onSend}
              onSendNow={onSendNow}
            />
          </>
        }
      />
      {controlSlots === undefined || controlSlots.asks === null || asks === null
        ? null
        : createPortal(
            <SettingLookContext.Provider value="fact">{asks}</SettingLookContext.Provider>,
            controlSlots.asks,
          )}
    </div>
  );
};
