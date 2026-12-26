import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { MountId, Session } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore, useSessionOpenQuestions } from '../../../../../store';
import { useNow } from '../../../../../shared/hooks/useNow';
import { autoRetryTargetsOf } from '../../../../auto/autoRetryTargetsOf';
import { branchEntriesOf } from '../../../central/branches/branchStoryOf';
import { useBranchDetails } from '../../../central/branches/useBranchDetails';
import { useBranchFacts } from '../../../central/branches/useBranchFacts';
import { cardsOnBoardOf } from '../../../central/next/cardsOnBoardOf';
import { overviewMovesOf } from '../../../central/next/overviewMovesOf';
import { useNextCards } from '../../../central/next/useNextCards';
import { useLiveGroups } from '../../../central/now/useLiveGroups';
import { useNowModel } from '../../../central/now/hooks/useNowModel';
import { overviewHasContentOf } from '../../../central/overviewHasContentOf';
import { useSessionWorkModel } from '../../../central/useSessionWorkModel';
import { AGENT_KIND_META, classifyAgent } from '../../../agent-kind';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import { waitingLendsOf } from '../../../../../store/slices/browser-lend/waitingLendsOf';
import { attentionReasonsOf } from '../../../../../store/slices/session-view/attentionReasonsOf';
import { cachedStageInfoOf } from '../../../../../store/slices/session-view/cachedStageInfoOf';
import { sessionSettleOf } from '../../../../../store/slices/session-view/settle/sessionSettleOf';
import { inPlaceFoldersOf } from '../../../../../store/slices/project-mounts/inPlaceFoldersOf';
import { useBranchNotes } from '../../../../resolve/notes/useBranchNotes';
import { useBranchBoard } from '../../BranchList/useBranchBoard';
import { leadWaitsOf } from '../leadWaitsOf';
import { toldAgentIdsOf } from '../toldAgentIdsOf';
import { needsYouItemsOf } from '../needsYouItemsOf';
import { nowItemsOf } from '../nowItemsOf';
import { questionNoteOf } from '../questionNoteOf';
import { useArchivedWorkRecord } from '../useArchivedWorkRecord';
import { useIsEmptySession } from '../useIsEmptySession';
import { useOverviewNotices } from '../useOverviewNotices';
import { useSessionPermissionAsk } from '../useSessionPermissionAsk';

type Params = {
  readonly session: Session;
};

const AUTO_CLOCK_MS = 15_000;

const NO_MOUNT_IDS: ReadonlySet<MountId> = new Set();

export const useOverviewModel = ({ session }: Params) => {
  const sessionId = session.id;
  const isArchived = session.archivedAt != null;
  useArchivedWorkRecord({ session });
  const model = useSessionWorkModel({ session });
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY);
  const openQuestions = useSessionOpenQuestions(sessionId);
  const clock = useNow(AUTO_CLOCK_MS, model.autoTrees.length > 0 || openQuestions.length > 0);
  const settledAt = useAppStore((state) => sessionSettleOf({ state, sessionId }).settledAt);
  const autoTargets = useMemo(
    () => autoRetryTargetsOf({ views: model.autoTrees, agents, now: clock, settledAt }),
    [agents, clock, model.autoTrees, settledAt],
  );
  const { cards, actionsFor, isReading, failedMountIds, retryingMountIds, retryMountRead } =
    useNextCards({ session, model, autoTargets });
  const groups = useLiveGroups({ model, agents, now: clock });
  const boardInfo = useAppStore((state) => cachedStageInfoOf({ state, session }));
  const boardReasons = useMemo(() => attentionReasonsOf({ info: boardInfo }), [boardInfo]);
  const moves = useMemo(
    () =>
      overviewMovesOf({
        cards: isArchived ? EMPTY_ARRAY : cardsOnBoardOf({ cards, reasons: boardReasons }),
      }),
    [boardReasons, cards, isArchived],
  );
  const looseQuestions = isArchived ? EMPTY_ARRAY : openQuestions;
  const permission = useSessionPermissionAsk({ sessionId, isEnabled: !isArchived });
  const browserAsk = useAppStore((state) =>
    isArchived ? null : (waitingLendsOf({ lends: state.browserLends[sessionId] })[0] ?? null),
  );
  const unsent = useAppStore((state) =>
    isArchived ? null : (state.pendingOpenQuestionDeliveries[sessionId] ?? null),
  );
  const { facts } = useBranchFacts({ sessionId, groups });
  const detailByMountId = useBranchDetails({ sessionId, facts });
  const branches = useMemo(
    () => branchEntriesOf({ facts, detailByMountId }),
    [detailByMountId, facts],
  );
  const entries = useMemo(
    () => [...branches.live, ...branches.finished],
    [branches.finished, branches.live],
  );
  const board = useBranchBoard({ session, entries });
  const leadWaits = useMemo(
    () =>
      isArchived
        ? EMPTY_ARRAY
        : leadWaitsOf({
            leads: board.leads,
            views: model.autoTrees,
            toldAgentIds: toldAgentIdsOf({
              cards: moves.needsYou,
              questions: looseQuestions,
              permission,
            }),
          }),
    [board.leads, isArchived, looseQuestions, model.autoTrees, moves.needsYou, permission],
  );
  const needsYou = useMemo(
    () =>
      needsYouItemsOf({
        moves: moves.needsYou,
        questions: looseQuestions,
        permission,
        leadWaits,
        browserAsk,
        unsent,
      }),
    [browserAsk, leadWaits, looseQuestions, moves.needsYou, permission, unsent],
  );
  const nowModel = useNowModel({ sessionId, groups });
  const now = useMemo(() => nowItemsOf({ model: nowModel }), [nowModel]);
  const projectByMount = useMemo(
    () =>
      new Map<string, string>(entries.map((entry) => [entry.fact.mountId, entry.fact.projectName])),
    [entries],
  );
  const kickerById = useMemo(
    () =>
      new Map(
        moves.needsYou.flatMap((card) => {
          const project = card.mountId === null ? undefined : projectByMount.get(card.mountId);
          return project === undefined ? [] : [[card.id, project] as const];
        }),
      ),
    [moves.needsYou, projectByMount],
  );
  const kindOverrides = useAppStore(
    useShallow((state) => agents.map((agent) => state.agentKindOverride?.[agent.id] ?? null)),
  );
  const noteById = useMemo(
    () =>
      new Map<string, string>(
        looseQuestions.map((question) => {
          const index = agents.findIndex((agent) => agent.id === question.createdByAgentId);
          const asker = agents[index];
          return [
            question.id,
            questionNoteOf({
              asker:
                asker === undefined
                  ? null
                  : AGENT_KIND_META[
                      classifyAgent({ agent: asker, override: kindOverrides[index] ?? null })
                    ].noun,
              age: formatAge({ from: question.createdAt, now: clock }),
              project:
                asker?.mountId === undefined ? null : (projectByMount.get(asker.mountId) ?? null),
              isBlocking: question.isBlocking,
            }),
          ];
        }),
      ),
    [agents, clock, kindOverrides, looseQuestions, projectByMount],
  );
  const rebaseCardMountIds = useMemo(
    () =>
      new Set(
        cards.flatMap((card) =>
          card.kind === 'rebase' && card.mountId !== null ? [card.mountId] : [],
        ),
      ),
    [cards],
  );
  const noticesView = useOverviewNotices({
    sessionId,
    isEnabled: !isArchived,
    rebaseCardMountIds,
  });
  const hasFolders = useAppStore((state) => inPlaceFoldersOf({ state, sessionId }).length > 0);
  const { unassigned } = useBranchNotes({ sessionId });
  const hasContent =
    overviewHasContentOf({
      entries,
      hasFolders,
      hasUnassignedNotes: unassigned.length > 0,
      hasClosedWorktree: noticesView.rows.some((row) => !row.isAttached),
    }) ||
    cards.length > 0 ||
    groups.length > 0 ||
    noticesView.notices.length > 0;
  const isEmpty = useIsEmptySession({ session, hasContent });
  return {
    isArchived,
    isReading: isReading && !isArchived,
    failedMountIds: isArchived ? NO_MOUNT_IDS : failedMountIds,
    retryingMountIds: isArchived ? NO_MOUNT_IDS : retryingMountIds,
    retryMountRead,
    isEmpty,
    actionsFor,
    moves,
    needsYou,
    kickerById,
    noteById,
    board,
    now,
    noticesView,
  };
};
