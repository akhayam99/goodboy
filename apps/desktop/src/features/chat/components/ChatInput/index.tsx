import { useRef } from 'react';
import type { AgentId, Session } from '@goodboy/types';
import { ConversationColumn } from '../ConversationColumn';
import { NAMES } from '../../../../shared/utils/names';
import { QueuedBubbles } from '../../queuedMessages/QueuedBubbles';
import { ConversationTail } from '../ConversationTail';
import type { ConversationTailSlots } from '../ConversationTail/conversationTailSlots';
import { useToast, useToastLift } from '../../../../shared/components/Toast';
import { useAttachments } from './hooks/useAttachments';
import { useChatPrefix } from './hooks/useChatPrefix';
import { useTurnRouting } from '../../../../shared/hooks/useTurnRouting';
import { useTurnDispatch } from './hooks/useTurnDispatch';
import { useRightSizeNudge } from './hooks/useRightSizeNudge';
import { useAgentSwitchSync } from './hooks/useAgentSwitchSync';
import { useAgentSelection } from './hooks/useAgentSelection';
import { useComposerDraft } from './hooks/useComposerDraft';
import { useOutputHandoffs } from './hooks/useOutputHandoffs';
import { useComposerQueue } from './hooks/useComposerQueue';
import { useComposerDataLoad } from './hooks/useComposerDataLoad';
import { useComposerSend } from './hooks/useComposerSend';
import { useComposerSuggestions } from './hooks/useComposerSuggestions';
import { useFirstMessageFocus } from './hooks/useFirstMessageFocus';
import { useConversationStop } from './hooks/useConversationStop';
import { useIsDenying } from './hooks/useIsDenying';
import { useComposerKeys } from './hooks/useComposerKeys';
import { composerView } from './composerView';
import { focusComposerTextarea } from './focusComposerTextarea';
import { ComposerGates } from './parts/ComposerGates';
import { ComposerDenyNote } from './parts/ComposerDenyNote';
import { ComposerQuickActions } from './parts/ComposerQuickActions';
import { ComposerDispatchError } from './parts/ComposerDispatchError';
import { ComposerSurface } from '../../../../shared/components/ComposerSurface';
import { PromptField } from '../../../../shared/components/PromptField';
import { DICTATION_TARGETS } from '../../../../shared/dictation/dictationTargets';
import { ComposerAttachmentsRow } from './parts/ComposerAttachmentsRow';
import { ComposerToolbar } from './parts/ComposerToolbar';
import { ComposerRoutingHint } from './parts/ComposerRoutingHint';
import { ComposerTray } from './parts/ComposerTray';
import { useAutoTreeViews } from '../../../auto/useAutoTreeViews';

type Props = {
  readonly session: Session;
  readonly agentId?: AgentId | null;
  readonly providerDisconnected?: boolean;
  readonly placeholderOverride?: string;
  readonly composerDock?: ConversationTailSlots;
};

export const ChatInput = ({
  session,
  agentId,
  providerDisconnected = false,
  placeholderOverride,
  composerDock: dock,
}: Props) => {
  const { selectedAgentId, activeAgentKind, sessionWorktree, isFirstTurnForAgent, isRunning } =
    useAgentSelection({ session, agentId });
  const autoViews = useAutoTreeViews({ sessionId: session.id });
  const isDenying = useIsDenying({ sessionId: session.id, agentId: selectedAgentId, isRunning });

  const { showToast } = useToast();

  const { value, setValue } = useComposerDraft({ selectedAgentId });

  const wrapperRef = useRef<HTMLDivElement>(null);

  const {
    attachments,
    setAttachments,
    isDragging,
    composerRef,
    fileInputRef,
    onFileInputChange,
    removeAttachment,
    files,
    clearSentAttachments,
    isRestored,
    attachOutputHandoffs,
  } = useAttachments({
    selectedAgentId,
    sessionWorktree,
    providerDisconnected,
    showToast,
  });
  useOutputHandoffs({ selectedAgentId, isReady: isRestored, wrapperRef, attachOutputHandoffs });
  useToastLift({ ref: composerRef });

  const prefix = useChatPrefix({ session, value, setValue });

  const routing = useTurnRouting({ session, agentId: selectedAgentId });
  const dispatch = useTurnDispatch({ sessionId: session.id, clearSentAttachments });

  const { enqueue, sendNow, queued, sendHeldAnyway } = useComposerQueue({
    sessionId: session.id,
    agentId: selectedAgentId,
    views: autoViews,
    setValue,
    setAttachments,
    routing,
    wrapperRef,
  });

  const rightSize = useRightSizeNudge({
    sessionId: session.id,
    isFirstTurnForAgent,
    value,
    attachments,
    effectiveProvider: routing.effectiveProvider,
    effectiveModel: routing.effectiveModelId,
    modelCandidates: routing.modelCandidates,
    allowOverride: routing.allowOverride,
  });

  useAgentSwitchSync({
    session,
    selectedAgentId,
    currentProviderRef: routing.currentProviderRef,
    currentModelRef: routing.currentModelRef,
    currentEffortRef: routing.currentEffortRef,
    setIsPicked: routing.setIsPicked,
    setSelectedProviderState: routing.setSelectedProviderState,
    setSelectedModelState: routing.setSelectedModelState,
    setEffortState: routing.setEffortState,
    setRightSizePending: rightSize.setRightSizePending,
    setRightSizeDismissed: rightSize.setRightSizeDismissed,
  });

  useComposerDataLoad({ session });

  const { sendWith, onSend, onSendNow, onSendAnyway } = useComposerSend({
    session,
    providerDisconnected,
    selectedAgentId,
    isRunning,
    value,
    setValue,
    attachments,
    setAttachments,
    routing,
    dispatch,
    rightSize,
    enqueue,
    sendNow,
  });

  const suggestions = useComposerSuggestions({
    session,
    setValue,
    setAttachments,
    routing,
    rightSize,
    sendWith,
  });

  const {
    isBlocked,
    isEmpty,
    canSend,
    sendDisabledTitle,
    placeholder: defaultPlaceholder,
    shouldFocusFirstMessage,
  } = composerView({
    session,
    providerDisconnected,
    isRunning,
    isFirstTurnForAgent,
    activeAgentKind,
    value,
    attachmentCount: attachments.length,
  });

  const placeholder = isBlocked ? defaultPlaceholder : (placeholderOverride ?? defaultPlaceholder);

  useFirstMessageFocus({ wrapperRef, selectedAgentId, shouldFocusFirstMessage });

  const { stop, isArmed, onEscape } = useConversationStop({
    sessionId: session.id,
    agentId: selectedAgentId,
    dock,
    isRunning,
  });
  const onKeyDown = useComposerKeys({
    wrapperRef,
    isEmpty: value === '' && attachments.length === 0,
    isPopoverOpen: prefix.popoverOpen,
    onEscape,
    setValue,
  });

  const hasTray = suggestions.length > 0;

  return (
    <ConversationColumn className="flex flex-col gap-2 pb-4 pt-2">
      <ConversationTail
        slot={dock?.slot ?? null}
        session={session}
        agentId={selectedAgentId}
        lead={dock?.lead}
        hasAsks={dock?.hasAsks === true}
        live={dock?.live ?? null}
        stop={stop}
        failure={dock?.failure ?? null}
        queued={
          <QueuedBubbles
            queued={queued}
            canEdit={isEmpty}
            retryLabel={isDenying ? NAMES.sendAndDeny : NAMES.retry}
          />
        }
      />
      <ComposerRoutingHint
        session={session}
        routing={routing}
        isShown={!isRunning && !providerDisconnected}
        onSendAnyway={canSend ? () => void onSendAnyway() : (sendHeldAnyway ?? undefined)}
      />
      <div className="flex flex-col">
        {hasTray && <ComposerTray suggestions={suggestions} />}
        <ComposerSurface surfaceRef={composerRef} drop={{ isDragging }} isJoinedAbove={hasTray}>
          <ComposerGates sessionId={session.id} agentId={selectedAgentId} routing={routing} />
          <ComposerAttachmentsRow session={session} files={files} />
          <ComposerDenyNote isShown={!isEmpty && isDenying} />
          <div className="relative" ref={wrapperRef} data-composer-field="">
            <ComposerQuickActions prefix={prefix} />
            <PromptField
              variant="bare"
              kind="message"
              label="Message to the agent"
              dictationTarget={DICTATION_TARGETS.agentMessage}
              value={value}
              onChange={prefix.onValueChange}
              onSubmit={(mode) => void (mode === 'now' && isRunning ? onSendNow() : onSend())}
              canSendNow={isRunning}
              isSubmitBlocked={prefix.popoverOpen}
              onKeyDown={onKeyDown}
              files={files}
              placeholder={placeholder}
              disabled={isBlocked}
              minRows={1}
              maxRows={6}
            />
          </div>
          <ComposerToolbar
            session={session}
            routing={routing}
            views={autoViews}
            isBlocked={isBlocked}
            agentId={selectedAgentId}
            attachmentCount={attachments.length}
            fileInputRef={fileInputRef}
            onFileInputChange={onFileInputChange}
            onInsertPrefix={(symbol) => {
              prefix.onValueChange(symbol);
              focusComposerTextarea(wrapperRef);
            }}
            isRunning={isRunning}
            canSend={canSend}
            isDenying={isDenying}
            sendDisabledTitle={sendDisabledTitle}
            onSend={() => void onSend()}
            stop={stop}
            isStopArmed={isArmed}
          />
        </ComposerSurface>
      </div>
      <ComposerDispatchError dispatch={dispatch} providerId={routing.effectiveProvider} />
    </ConversationColumn>
  );
};
