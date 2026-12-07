import { useMemo } from 'react';
import { MessageSquare, type IconGlyph } from '@goodboy/ui/icons';
import { formatError, type Tone } from '@goodboy/ui';
import type { OpenQuestion, Session, SessionEvent, SessionId } from '@goodboy/types';
import { useAppStore, useSessionHasUnread } from '../../../../../../store';
import { useFixableThreadIds } from '../../../../../resolve/useFixableThreadIds';
import { fixLabel } from '../../../../../resolve/reviewLaunchCopy';
import { requestReview } from '../../../../../review/reviewRequest';
import { pendingMountProposals } from '../../../../../../store/slices/project-mounts/materializationProposals';
import { SUGGESTION_ICONS } from '../../../../../suggestions/suggestionIcons';
import type { BoardNavigation } from '../../useBoardNavigation';

export type DynamicAction = {
  readonly key: string;
  readonly icon: IconGlyph;
  readonly tone: Extract<Tone, 'primary' | 'warning' | 'danger'>;
  readonly label: string;
  readonly onClick: () => void;
};

const EMPTY_QUESTIONS: ReadonlyArray<OpenQuestion> = [];
const EMPTY_EVENTS: ReadonlyArray<SessionEvent> = [];
const MAX_MOUNT_ACTIONS = 2;

export const useDynamicActions = (
  session: Session,
  nav: BoardNavigation,
): ReadonlyArray<DynamicAction> => {
  const id = session.id as SessionId;
  const openQuestions = useAppStore((s) => s.sessionOpenQuestions[id] ?? EMPTY_QUESTIONS);
  const events = useAppStore((s) => s.sessionEvents?.[id] ?? EMPTY_EVENTS);
  const ensureProjectMounted = useAppStore((s) => s.ensureProjectMounted);
  const emitNotification = useAppStore((s) => s.emitNotification);
  const hasUnread = useSessionHasUnread(id);

  const mountProposals = useMemo(() => pendingMountProposals({ events }), [events]);
  const eligibleThreadIds = useFixableThreadIds({ sessionId: id });
  const eligibleThreads = eligibleThreadIds.length;

  return useMemo(() => {
    const openCount = openQuestions.filter((q) => q.status === 'open').length;

    const actions: DynamicAction[] = [];
    if (openCount > 0) {
      actions.push({
        key: 'questions',
        icon: SUGGESTION_ICONS['answer-questions'],
        tone: 'warning',
        label: openCount === 1 ? '1 open question' : `${openCount} open questions`,
        onClick: () => nav.openQuestions(session),
      });
    }
    for (const proposal of mountProposals.slice(0, MAX_MOUNT_ACTIONS)) {
      actions.push({
        key: `mount:${proposal.projectId}`,
        icon: SUGGESTION_ICONS['mount-project'],
        tone: 'warning',
        label: `Mount ${proposal.projectName}`,
        onClick: () => {
          void ensureProjectMounted({
            sessionId: id,
            projectId: proposal.projectId,
            reason: proposal.reason,
          }).catch((error: unknown) => {
            void emitNotification({
              kind: 'error',
              severity: 'error',
              title: "Couldn't add the folder",
              body: formatError(error),
              sessionId: id,
            });
          });
        },
      });
    }
    if (eligibleThreads > 0) {
      actions.push({
        key: 'resolve',
        icon: SUGGESTION_ICONS['resolve-threads'],
        tone: 'primary',
        label: fixLabel({ count: eligibleThreads }),
        onClick: () =>
          requestReview({
            getState: useAppStore.getState,
            sessionId: id,
            request: { kind: 'fix', threadIds: eligibleThreadIds },
          }),
      });
    }
    if (hasUnread) {
      actions.push({
        key: 'unread',
        icon: MessageSquare,
        tone: 'primary',
        label: 'unread reply',
        onClick: () => nav.openUnreadReply(session),
      });
    }
    return actions;
  }, [
    session,
    nav,
    openQuestions,
    hasUnread,
    mountProposals,
    ensureProjectMounted,
    emitNotification,
    eligibleThreads,
    eligibleThreadIds,
    id,
  ]);
};
