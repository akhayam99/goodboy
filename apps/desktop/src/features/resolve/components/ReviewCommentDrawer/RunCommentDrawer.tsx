import { useCallback, useEffect, useMemo, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Agent, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectOpenDrawer } from '../../../../store/slices/drawer/selectOpenDrawer';
import { eventMatches } from '../../../../shared/keyboard/dispatcher';
import { isTypingTarget } from '../../../../shared/keyboard/isTypingTarget';
import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import { agentThreadIds } from '../../../session/agentThreadIds';
import { useReviewCommentController } from '../../hooks/useReviewCommentController';
import { useReviewCommentDrawerSlot } from '../../hooks/useReviewCommentDrawerSlot';
import { openReviewCommentHere } from '../../openReviewCommentHere';
import { useReviewEntries } from '../ReviewFlow/useReviewEntries';
import { useReviewPush } from '../ReviewFlow/useReviewPush';
import { ReviewCommentDrawer } from '.';

type Props = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
};

type StepParams = {
  readonly delta: 1 | -1;
};

type SelectParams = {
  readonly threadId: string;
};

export const RunCommentDrawer = ({ sessionId, agent }: Props) => {
  const mountId = agent.mountId ?? null;
  const { all } = useReviewEntries({ sessionId, scope: 'all', mountId });
  const push = useReviewPush({ sessionId, mountId });
  const slot = useReviewCommentDrawerSlot();
  const openDrawer = useAppStore((state) => state.openDrawer);
  const closeDrawer = useAppStore((state) => state.closeDrawer);
  const loadResolveSession = useAppStore((state) => state.loadResolveSession);
  const refreshReviewSource = useAppStore((state) => state.refreshReviewSource);
  const openThreadId = useAppStore((state) => {
    const open = selectOpenDrawer(state);
    return open?.kind === 'conversation' && open.sessionId === sessionId
      ? open.payload.threadId
      : null;
  });
  const threadIds = useMemo(() => [...new Set(agentThreadIds(agent))], [agent]);
  const entries = useMemo(
    () => threadIds.flatMap((threadId) => all.filter((entry) => entry.threadId === threadId)),
    [all, threadIds],
  );
  const controller = useReviewCommentController({ sessionId, entries, threadIds });
  const { resetFor } = controller;
  const opened =
    openThreadId === null
      ? null
      : (entries.find((entry) => entry.threadId === openThreadId) ?? null);
  const isMissing = openThreadId !== null && opened === null;

  useEffect(() => {
    if (!isMissing) {
      return;
    }
    void loadResolveSession({ sessionId });
    void refreshReviewSource({ sessionId, silent: true });
  }, [isMissing, loadResolveSession, refreshReviewSource, sessionId]);

  const select = useCallback(
    ({ threadId }: SelectParams): void => {
      resetFor(threadId);
      openReviewCommentHere({ openDrawer, sessionId, threadId });
    },
    [openDrawer, resetFor, sessionId],
  );

  const close = useCallback((): void => {
    closeDrawer();
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(`[data-comment-run-origin="${CSS.escape(agent.id)}"]`)
        ?.focus(),
    );
  }, [agent.id, closeDrawer]);

  const step = ({ delta }: StepParams): void => {
    const index = threadIds.findIndex((threadId) => threadId === openThreadId);
    const next = threadIds[index + delta];
    if (index === -1 || next === undefined) {
      return;
    }
    select({ threadId: next });
  };

  const onKeyDown = ({ nativeEvent: native }: KeyboardEvent<HTMLDivElement>): void => {
    if (isTypingTarget(native.target)) {
      return;
    }
    if (
      eventMatches({ event: native, entry: SHORTCUTS['review.next'] }) ||
      eventMatches({ event: native, entry: SHORTCUTS['review.down'] })
    ) {
      native.preventDefault();
      step({ delta: 1 });
      return;
    }
    if (
      eventMatches({ event: native, entry: SHORTCUTS['review.previous'] }) ||
      eventMatches({ event: native, entry: SHORTCUTS['review.up'] })
    ) {
      native.preventDefault();
      step({ delta: -1 });
    }
  };

  if (slot === null || openThreadId === null) {
    return null;
  }
  const index = threadIds.indexOf(openThreadId);
  return createPortal(
    <div data-lead-comment-drawer={agent.id} className="contents" onKeyDown={onKeyDown}>
      <ReviewCommentDrawer
        sessionId={sessionId}
        mountId={mountId}
        entry={opened}
        entries={entries}
        push={push}
        position={threadIds.length > 1 ? { index, total: threadIds.length } : null}
        hasRunLine={false}
        binding={controller.bind(openThreadId)}
        onClose={close}
        onSelect={(threadId) => select({ threadId })}
        onTryAgain={() => void controller.retryRun(openThreadId)}
        onStartOver={() => void controller.startOver(openThreadId)}
      />
    </div>,
    slot,
  );
};
