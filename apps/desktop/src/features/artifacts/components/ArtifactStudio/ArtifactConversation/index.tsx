import { useEffect } from 'react';
import { Button, Divider, cn, TruncatedText } from '@goodboy/ui';
import { PANE_RHYTHM } from '@goodboy/ui';
import type { Agent, SessionArtifact, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { READ_FAILED } from '../../../../../store/slices/notifications/errorRecovery';
import { ChatView } from '../../../../chat/components/ChatView';
import { appendArtifactAttachment } from '../../../artifactConversationAttachment';
import { ArtifactCreateAnother } from '../ArtifactCreateAnother';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';

type Props = {
  readonly sessionId: SessionId;
  readonly artifact: SessionArtifact;
  readonly agent: Agent | null;
  readonly isWorkflowOwned: boolean;
};

export const ArtifactConversation = ({ sessionId, artifact, agent, isWorkflowOwned }: Props) => {
  const agentId = artifact.agentId;
  const session = useAppStore((s) => sessionById(s.sessions, sessionId) ?? null);
  const isActive = useAppStore((s) => s.currentSessionId === sessionId);
  const draft = useAppStore((s) => s.agentDraft?.[agentId] ?? '');
  const setAgentDraft = useAppStore((s) => s.setAgentDraft);
  const openArtifactConversation = useAppStore((s) => s.openArtifactConversation);
  const closeArtifactConversation = useAppStore((s) => s.closeArtifactConversation);
  const hasAgent = agent !== null;
  const hasReadRuns = useAppStore((state) => state.autoTreeViews[sessionId] !== undefined);
  const loadAutoTrees = useAppStore((state) => state.loadAutoTrees);
  const reportError = useAppStore((state) => state.reportError);

  useEffect(() => {
    if (hasReadRuns) {
      return;
    }
    loadAutoTrees({ sessionId }).catch((error: unknown) => {
      void reportError({
        recovery: READ_FAILED,
        title: "Couldn't read the runs",
        error,
        sessionId,
      });
    });
  }, [hasReadRuns, loadAutoTrees, reportError, sessionId]);

  useEffect(() => {
    if (!hasAgent) {
      return;
    }
    openArtifactConversation({ sessionId, agentId });
    return () => closeArtifactConversation({ sessionId, agentId });
  }, [hasAgent, sessionId, agentId, openArtifactConversation, closeArtifactConversation]);

  const attach = () => {
    setAgentDraft(agentId, appendArtifactAttachment({ draft, artifact }));
  };

  const followUpNote = isWorkflowOwned
    ? "This is the step transcript. A follow up adds another output, it doesn't rewrite this artifact."
    : "A follow up adds another output, it doesn't rewrite this artifact.";

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className={cn('flex shrink-0 flex-col gap-2', PANE_RHYTHM.header)}>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-tight">
          <div className="flex min-w-0 flex-1 items-baseline gap-2">
            <span
              data-testid="artifact-conversation-recipient"
              className="shrink-0 text-meta text-foreground"
            >
              {agent === null
                ? 'The agent behind this artifact is gone'
                : `Writing to ${agent.name}`}
            </span>
            <TruncatedText className="min-w-0 truncate text-meta text-muted-foreground">
              {followUpNote}
            </TruncatedText>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={attach}
              disabled={!hasAgent}
              data-testid="artifact-attach"
              title="The agent doesn't see your edits until you attach the artifact"
            >
              Attach {artifact.kind}
            </Button>
            <ArtifactCreateAnother
              sessionId={sessionId}
              artifact={artifact}
              isWorkflowOwned={isWorkflowOwned}
            />
          </div>
        </div>
      </div>
      <Divider />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {session === null || !hasAgent ? (
          <p className={cn('text-meta text-muted-foreground', PANE_RHYTHM.body)}>
            This artifact has no agent to talk to in this session.
          </p>
        ) : (
          <ChatView session={session} isActive={isActive} />
        )}
      </div>
    </div>
  );
};
