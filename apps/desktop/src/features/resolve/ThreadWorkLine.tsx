import { Button, Tooltip, WorkNode } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { usePendingAction } from '../../shared/hooks/usePendingAction';
import { ElapsedSince } from '../../shared/components/ElapsedSince';
import { useShowToast } from '../../shared/components/Toast/useShowToast';
import { NAMES } from '../../shared/utils/names';
import { useAppStore } from '../../store';
import { agentStepPhraseOf } from '../live-state/itemWork/agentStepPhraseOf';
import { AGENT_KIND_META } from '../session/agent-kind';
import { FIX_STOPPED_MESSAGE } from './fixStoppedMessage';
import { FIX_STARTS, LANE_QUEUED_SENTENCE, TAKE_BACK } from './laneCopy';
import { useReadyFixFirst } from './hooks/useReadyFixFirst';
import { stopFixWithResume } from './stopFixWithResume';
import type { CommentTarget } from './components/CommentResult/CommentResultChange';
import { FixBeforeLine } from './FixBeforeLine';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly isQueued: boolean;
  readonly onGoToComment?: ((target: CommentTarget) => void) | undefined;
};

const RUNNING_MARK = { kind: 'dot' } as const;
const STOP_FAILED = "Couldn't stop the fix";

export const ThreadWorkLine = ({ sessionId, agentId, isQueued, onGoToComment }: Props) => {
  const openDrawer = useAppStore((state) => state.openDrawer);
  const showToast = useShowToast();
  const pending = usePendingAction({ sessionId });
  const step = useAppStore((state) => {
    const transcript = agentId === null ? undefined : state.transcripts[agentId];
    return transcript === undefined || isQueued ? null : agentStepPhraseOf({ transcript });
  });
  const attempt = useAppStore(
    (state) =>
      state.sessionResolveAttempts[sessionId]
        ?.filter((candidate) => candidate.agentId === agentId)
        .at(-1) ?? null,
  );
  const readyThreadId = useReadyFixFirst({ attempt: isQueued ? attempt : null });
  const stopKey = `comment.stop:${agentId ?? ''}`;
  const stop =
    agentId === null ? null : (
      <Button
        size="sm"
        variant="quiet"
        data-thread-verb="stop"
        isBusy={pending.pendingKeys.has(stopKey)}
        onClick={() =>
          void pending.run({
            key: stopKey,
            failureTitle: STOP_FAILED,
            task: () =>
              stopFixWithResume({
                getState: useAppStore.getState,
                showToast,
                sessionId,
                agentId,
                lane: null,
                message: FIX_STOPPED_MESSAGE,
              }),
          })
        }
      >
        {isQueued ? TAKE_BACK : NAMES.stop}
      </Button>
    );
  if (isQueued) {
    return (
      <div className="flex min-w-0 items-center justify-between gap-default">
        {readyThreadId === null ? (
          <p role="status" className="min-w-0 text-ui text-muted-foreground">
            {LANE_QUEUED_SENTENCE}
          </p>
        ) : (
          <FixBeforeLine
            sessionId={sessionId}
            threadId={readyThreadId}
            onGoToComment={onGoToComment}
          />
        )}
        {stop}
      </div>
    );
  }
  return (
    <div data-thread-work="" className="flex min-w-0 items-center gap-tight text-ui">
      <span aria-hidden className="flex shrink-0">
        <WorkNode size="sm" state="running" mark={RUNNING_MARK} label="" />
      </span>
      <Tooltip content={NAMES.openTranscript} anchorClassName="min-w-0 flex-1">
        <Button
          size="sm"
          variant="quiet"
          disabled={agentId === null}
          className="max-w-full"
          onClick={() =>
            agentId === null
              ? undefined
              : openDrawer({ kind: 'transcript', sessionId, payload: { agentId } })
          }
        >
          <span className="min-w-0 truncate">
            <span className="text-foreground">{AGENT_KIND_META.resolver.noun}</span>
            {` · ${step ?? FIX_STARTS}`}
          </span>
          {attempt?.startedAt == null ? null : <ElapsedSince startedAt={attempt.startedAt} />}
        </Button>
      </Tooltip>
      {stop}
    </div>
  );
};
