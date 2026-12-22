import type { UnsentCommentsConfirm } from '../../../../plans/unsentCommentsConfirmOf';
import { useCallback, useRef, useState } from 'react';
import type { ConfirmRole } from '@goodboy/ui';
import type { MountId, Session } from '@goodboy/types';
import { NAMES } from '../../../../../shared/utils/names';
import { EMPTY_ARRAY, agentPlace, sessionPlace, useAppStore } from '../../../../../store';
import { branchPlace } from '../../../../../store/slices/navigation/place';
import { ReportedError } from '../../../../../store/slices/notifications/reportedError';
import type { RebaseAllRun } from '../../../../../store/slices/rebaseAll/types';
import type {
  ActionCardActionTarget,
  ActionTrack,
  FoldedVerb,
  SuggestionActionTarget,
} from '../../../../actions/types';
import { autoTreeOfAgent } from '../../../../auto/autoTreeOfAgent';
import { tabForFactOf } from '../../../../branch/tabForFactOf';
import { useAutoTreeActions } from '../../../../auto/chat/useAutoTreeActions';
import { autoUnavailableReason } from '../../../../auto/autoUnavailableReason';
import { rebaseVerbLabelOf } from '../../../../work/sendToLead/rebaseVerbLabelOf';
import type { RebaseStopRow } from '../../../../history/rebaseStopRowOf';
import { useRebaseStopRows } from '../../../../history/useRebaseStopRows';
import { selectWritableMounts } from '../../../../../store/slices/project-mounts/selectors';
import { rebaseStopVerbs } from '../../../../../store/slices/history/rebaseStopVerbs';
import { pendingChoiceIds } from '../../../../suggestions/pendingChoiceIds';
import { useSuggestionRunner } from '../../../../suggestions/useSuggestionRunner';
import type { RebasePick, SessionSuggestion, SuggestionStop } from '../../../../suggestions/types';
import { CONFIRM_ROLE } from './confirmRoles';
import { stopKeyOf, type StopKeyParams } from './stopKeyOf';
import type { AgentKind } from '../../../agent-kind';
import { useTimelineOpen } from '../../../hooks/useTimelineOpen';
import type { NeedsYouOwner } from '../../../timeline/needsYou';
import type { ActionCardModel, AutoActionTarget } from '../actionCardsOf';
import { foldSecondVerb } from '../foldSecondVerb';
import { foldVerbs } from '../foldVerbs';
import { foldedVerbOf } from '../foldedVerbOf';
import { useOpenNeedsYou } from '../useOpenNeedsYou';

type Params = {
  readonly session: Session;
};

export type CardVerb = {
  readonly label: string;
  readonly ariaLabel: string | undefined;
  readonly isDisabled: boolean;
  readonly blockedReason?: string;
  readonly isBusy: boolean;
  readonly confirmRole: ConfirmRole | null;
  readonly confirm: UnsentCommentsConfirm | null;
  readonly picker: RebasePick | null;
  readonly run: () => void;
};

type CardMenu = {
  readonly target: SuggestionActionTarget;
  readonly pendingChoiceIds: ReadonlySet<string>;
  readonly isHeld: boolean;
  readonly isDisabled: boolean;
  readonly trackChoice: ActionTrack;
};

export type CardActions = {
  readonly main: CardVerb | null;
  readonly second: CardVerb | null;
  readonly failure: string | null;
  readonly isBusy: boolean;
  readonly agentKind: AgentKind | null;
  readonly menu: CardMenu | null;
  readonly foldedTarget: ActionCardActionTarget | null;
  readonly stop?: CardVerb | null;
};

export type ActionCardActions = {
  readonly actionsFor: (params: ActionsParams) => CardActions;
  readonly isHidden: (params: CardParams) => boolean;
};

type OwnerParams = {
  readonly owner: NeedsYouOwner;
};

type KeyParams = {
  readonly key: string;
};

type FailureParams = KeyParams & {
  readonly message: string;
};

type RunOnceParams = KeyParams & {
  readonly task: () => Promise<void>;
};

type AutoParams = {
  readonly target: AutoActionTarget;
};

type CardParams = {
  readonly card: ActionCardModel;
};

type ActionsParams = CardParams & {
  readonly isNarrow?: boolean;
};

type SuggestionParams = {
  readonly suggestion: SessionSuggestion;
};

type VerbParams = {
  readonly label: string;
  readonly ariaLabel?: string;
  readonly run: () => void;
  readonly isBusy?: boolean;
  readonly isDisabled?: boolean;
  readonly blockedReason?: string;
  readonly confirmRole?: ConfirmRole | null;
  readonly confirm?: UnsentCommentsConfirm | null;
  readonly picker?: RebasePick | null;
};

const ownerVerbOf = ({ owner }: OwnerParams): string => {
  if (owner.kind === 'question' || owner.question !== null) {
    return 'Answer';
  }
  switch (owner.kind) {
    case 'fixRun':
      return 'Open comments';
    case 'rebase':
      return 'Open rebase';
    case 'agent':
      return 'Open';
    default: {
      const exhaustive: never = owner.kind;
      return exhaustive;
    }
  }
};

type TaskParams = {
  readonly task: () => Promise<unknown>;
};

type LaterParams = TaskParams & {
  readonly key: string;
};

type StopVerbParams = {
  readonly row: RebaseStopRow;
  readonly owner: NeedsYouOwner;
  readonly mountId: MountId;
  readonly key: string;
};

type BatchParams = {
  readonly batch: RebaseAllRun | undefined;
  readonly mountId: MountId;
};

const batchFailureOf = ({ batch, mountId }: BatchParams): string | null => {
  if (batch === undefined || batch.phase !== 'done') {
    return null;
  }
  const branch = batch.branches.find((candidate) => candidate.mountId === mountId);
  return branch?.state === 'failed' ? branch.message : null;
};

type ErrorParams = {
  readonly error: unknown;
};

const messageOf = ({ error }: ErrorParams): string =>
  error instanceof Error ? error.message : String(error);

type StopOnceParams = StopKeyParams & {
  readonly stopAction: SuggestionStop;
};

const RETRY_LABEL = 'Retry';

const GONE_REASON = 'This agent is no longer in this session. It was deleted or moved.';

const verbOf = ({
  label,
  ariaLabel,
  run,
  isBusy = false,
  isDisabled = false,
  blockedReason,
  confirmRole = null,
  confirm = null,
  picker = null,
}: VerbParams): CardVerb => ({
  label,
  ariaLabel,
  isDisabled,
  ...(blockedReason !== undefined && { blockedReason }),
  isBusy,
  confirmRole,
  confirm,
  picker,
  run,
});

export const useActionCardActions = ({ session }: Params): ActionCardActions => {
  const sessionId = session.id;
  const navigate = useAppStore((s) => s.navigate);
  const loadAutoTrees = useAppStore((s) => s.loadAutoTrees);
  const continueStoppedAgent = useAppStore((s) => s.continueStoppedAgent);
  const treeActions = useAutoTreeActions({ sessionId });
  const openTargetFor = useTimelineOpen({ sessionId });
  const openNeedsYou = useOpenNeedsYou({ sessionId, openTargetFor });
  const stopRowFor = useRebaseStopRows({ sessionId });
  const batch = useAppStore((s) => s.rebaseAllRuns[sessionId]);
  const autoBlockedReason = useAppStore((s) => autoUnavailableReason({ state: s }));
  const leadLabel = useAppStore((s) => rebaseVerbLabelOf({ leads: s.workLeads, sessionId }));
  const [failures, setFailures] = useState<ReadonlyMap<string, string>>(new Map());
  const [droppedIds, setDroppedIds] = useState<ReadonlySet<string>>(new Set());
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const inFlight = useRef(new Set<string>());

  const setFailure = useCallback(({ key, message }: FailureParams) => {
    setFailures((current) => new Map(current).set(key, message));
  }, []);

  const clearFailure = useCallback(({ key }: KeyParams) => {
    setFailures((current) => {
      if (!current.has(key)) {
        return current;
      }
      const next = new Map(current);
      next.delete(key);
      return next;
    });
  }, []);

  const runner = useSuggestionRunner({
    session,
    onSelectQuestions: () => navigate({ to: sessionPlace({ sessionId }) }),
    onFailure: setFailure,
  });

  const runOnce = async ({ key, task }: RunOnceParams): Promise<void> => {
    if (inFlight.current.has(key)) {
      return;
    }
    inFlight.current.add(key);
    clearFailure({ key });
    setBusyIds((current) => new Set(current).add(key));
    try {
      await task();
    } catch (error) {
      if (!(error instanceof ReportedError)) {
        setFailure({ key, message: messageOf({ error }) });
      }
    } finally {
      inFlight.current.delete(key);
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  };

  const stopOnce = async ({ id, stopAction }: StopOnceParams): Promise<void> => {
    const stopKey = stopKeyOf({ id });
    if (inFlight.current.has(stopKey)) {
      return;
    }
    inFlight.current.add(stopKey);
    setBusyIds((current) => new Set(current).add(stopKey));
    try {
      await stopAction.run();
    } catch (error) {
      setFailure({ key: id, message: `${stopAction.failureTitle}. ${messageOf({ error })}` });
    } finally {
      inFlight.current.delete(stopKey);
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(stopKey);
        return next;
      });
    }
  };

  const retryAuto = async ({ card, target }: CardParams & AutoParams): Promise<void> => {
    await loadAutoTrees({ sessionId });
    const state = useAppStore.getState();
    const found = autoTreeOfAgent({
      views: state.autoTreeViews[sessionId] ?? EMPTY_ARRAY,
      agentId: target.agentId,
    });
    const child = (state.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY).find(
      (agent) => agent.id === target.agentId,
    );
    if (found?.kind !== 'child') {
      setFailure({ key: card.id, message: GONE_REASON });
      return;
    }
    if (target.kind === 'neverStarted') {
      const isQueued =
        (found.delegation.state === 'accepted' || found.delegation.state === 'starting') &&
        found.delegation.settledAt === null;
      if (!isQueued || child?.startedAt !== undefined) {
        setDroppedIds((current) => new Set(current).add(card.id));
        return;
      }
    }
    await continueStoppedAgent({ sessionId, agentId: target.agentId });
  };

  const openAuto = ({ target }: AutoParams) =>
    navigate({ to: agentPlace({ sessionId, agentId: target.rootAgentId }) });

  const ownerActions = ({ owner }: OwnerParams): CardActions => ({
    main: verbOf({
      label: ownerVerbOf({ owner }),
      run: () => openNeedsYou({ owner }),
    }),
    second: null,
    failure: null,
    isBusy: false,
    agentKind: null,
    menu: null,
    foldedTarget: null,
  });

  const runLater =
    ({ key, task }: LaterParams) =>
    (): void =>
      void runOnce({
        key,
        task: async () => {
          await task();
        },
      });

  const stopMainOf = ({ row, owner, mountId, key }: StopVerbParams): Omit<VerbParams, 'isBusy'> => {
    const verbs = rebaseStopVerbs({ get: useAppStore.getState, sessionId, mountId });
    const runIt = ({ task }: TaskParams) => runLater({ key, task });
    switch (row.verb) {
      case 'resolve-auto':
        return {
          label: leadLabel,
          isDisabled: autoBlockedReason !== null,
          run: runIt({ task: verbs.resolveWithAuto }),
        };
      case 'bring-in':
        return { label: NAMES.rebaseOnThem, run: runIt({ task: verbs.bringIn }) };
      case 'retry-rebase':
        return { label: 'Retry rebase', run: runIt({ task: verbs.retryRebase }) };
      case 'fix-push':
        return { label: NAMES.fixPushWithAgent, run: runIt({ task: verbs.fixPush }) };
      case 'open':
        return { label: ownerVerbOf({ owner }), run: () => openNeedsYou({ owner }) };
      default: {
        const exhaustive: never = row.verb;
        return exhaustive;
      }
    }
  };

  const stopActions = ({ card, owner }: CardParams & OwnerParams): CardActions => {
    const mount = selectWritableMounts({ state: useAppStore.getState(), sessionId }).find(
      (candidate) => candidate.mountId === owner.mountId,
    );
    const row = mount === undefined ? null : stopRowFor({ mountId: mount.mountId });
    if (mount === undefined || row === null) {
      return ownerActions({ owner });
    }
    const mountId = mount.mountId;
    const key = card.id;
    const isBusy = busyIds.has(key);
    const stopVerbs = rebaseStopVerbs({ get: useAppStore.getState, sessionId, mountId });
    const later = ({ task }: TaskParams) => runLater({ key, task });
    const main = stopMainOf({ row, owner, mountId, key });
    const verbs: ReadonlyArray<FoldedVerb> = [
      ...(row.isAsking
        ? [
            {
              id: `${key}:myself`,
              label: 'Resolve in terminal',
              run: later({ task: stopVerbs.resolveMyself }),
            },
          ]
        : []),
      ...(row.state === 'origin-moved' && row.hasBackup
        ? [
            {
              id: `${key}:undo`,
              label: 'Undo rebase',
              run: later({ task: stopVerbs.undoRebase }),
            },
          ]
        : []),
      ...(row.canKeep
        ? [
            {
              id: `${key}:keep`,
              label: 'Abort rebase',
              run: later({ task: stopVerbs.keep }),
            },
          ]
        : []),
      { id: `${key}:open`, label: 'Open branch', run: () => openNeedsYou({ owner }) },
    ];
    return {
      main: verbOf({
        ...main,
        ariaLabel: `${main.label} on ${mount.branch}`,
        isBusy,
      }),
      second: null,
      failure: failures.get(key) ?? batchFailureOf({ batch, mountId }),
      isBusy,
      agentKind: null,
      menu: null,
      foldedTarget: { kind: 'actionCard', sessionId, verbs },
    };
  };

  const autoActions = ({ card, target }: CardParams & AutoParams): CardActions => {
    const key = card.id;
    const isBusy = busyIds.has(key);
    const failure = failures.get(key) ?? null;
    const open = verbOf({ label: 'Open the Lead', run: () => openAuto({ target }) });
    const review = verbOf({ label: 'Review plan', run: () => openAuto({ target }) });
    const canRetry = target.canRetry && target.kind !== 'approve' && target.kind !== 'blocked';
    const view =
      target.kind === 'approve' || target.kind === 'blocked'
        ? null
        : ((useAppStore.getState().autoTreeViews[sessionId] ?? EMPTY_ARRAY).find(
            (candidate) => candidate.tree.rootAgentId === target.rootAgentId,
          ) ?? null);
    const stop =
      view === null
        ? null
        : verbOf({
            label: 'Stop',
            ariaLabel: NAMES.stopRun,
            isBusy: treeActions.stoppingTreeId === view.tree.id,
            run: () => void treeActions.stop({ view }),
          });
    const treeFailure =
      view === null || treeActions.failure === null || treeActions.failure.treeId !== view.tree.id
        ? null
        : `${treeActions.failure.title}. ${treeActions.failure.message}`;
    if (!canRetry) {
      return {
        main: target.kind === 'approve' ? review : open,
        second: null,
        failure: failure ?? treeFailure,
        isBusy: false,
        agentKind: null,
        menu: null,
        foldedTarget: null,
        stop,
      };
    }
    return {
      main: verbOf({
        label: RETRY_LABEL,
        ariaLabel: `${RETRY_LABEL} "${target.role}"`,
        isBusy,
        run: () => void runOnce({ key, task: () => retryAuto({ card, target }) }),
      }),
      second: open,
      failure: failure ?? treeFailure,
      isBusy,
      agentKind: null,
      menu: null,
      foldedTarget: null,
      stop,
    };
  };

  const suggestionActions = ({ suggestion }: SuggestionParams): CardActions => {
    const actions = runner.trackedActions({ suggestion });
    const primary = actions.primary;
    const { pendingKeys } = runner.pending;
    const choiceIds = pendingChoiceIds({ suggestion, pendingKeys });
    const isPending = pendingKeys.has(suggestion.id);
    const isChoicePending = choiceIds.size > 0;
    const isActionBusy = isPending || isChoicePending || primary?.isBusy === true;
    const failureKey = [...failures.keys()].find(
      (key) => key === suggestion.id || key.startsWith(`${suggestion.id}:choice:`),
    );
    const storedFailure = suggestion.kind === 'open-pr' ? suggestion.payload.scribeError : null;
    const failure =
      failureKey === undefined ? storedFailure : (failures.get(failureKey) ?? storedFailure);
    const visibleLabel = primary?.shortLabel ?? primary?.label ?? '';
    const retryTitle = primary?.label ?? '';
    const agentKind = primary?.agentKind ?? null;
    const openCheck =
      suggestion.kind === 'fix-checks'
        ? verbOf({
            label: 'Open check',
            run: () =>
              navigate({
                to: tabForFactOf({
                  sessionId,
                  mountId: suggestion.payload.mountId,
                  fact: suggestion.kind,
                }),
              }),
          })
        : null;
    const editText =
      suggestion.kind === 'open-pr' && actions.stop === undefined && primary !== null
        ? verbOf({
            label: 'Edit text',
            run: () =>
              navigate({
                to: branchPlace({
                  sessionId,
                  mountPath: suggestion.payload.worktreePath,
                  tab: 'pr',
                }),
              }),
          })
        : null;
    const second = actions.second;
    const reviewHistory =
      second === undefined ? null : verbOf({ label: second.label, run: () => void second.run() });
    const stopAction = actions.stop;
    const stop =
      stopAction === undefined || (stopAction.isWhileBusy === true && !isPending)
        ? null
        : verbOf({
            label: stopAction.label,
            ariaLabel: stopAction.ariaLabel,
            isBusy: busyIds.has(stopKeyOf({ id: suggestion.id })),
            run: () => void stopOnce({ id: suggestion.id, stopAction }),
          });
    const target: SuggestionActionTarget = {
      kind: 'suggestion',
      sessionId,
      suggestion,
      startsRole: agentKind,
      onNotNow: () => runner.onNotNow({ suggestion }),
    };
    return {
      main:
        primary === null
          ? null
          : verbOf({
              label: failure === null ? visibleLabel : RETRY_LABEL,
              ariaLabel:
                failure !== null
                  ? `Retry ${retryTitle}`
                  : visibleLabel === primary.label
                    ? undefined
                    : primary.label,
              isDisabled: primary.isDisabled || (isChoicePending && !isPending),
              blockedReason: primary.blockedReason,
              isBusy: isPending,
              confirmRole:
                primary.requiresConfirm === true
                  ? (CONFIRM_ROLE[suggestion.kind] ?? 'primary')
                  : null,
              confirm: primary.confirm ?? null,
              picker:
                primary.shouldOpenPicker === true && suggestion.kind === 'rebase-project'
                  ? {
                      sessionId,
                      targets: suggestion.payload.targets,
                      track: runner.trackChoiceFor({ suggestion, actions }),
                    }
                  : null,
              run: () => {
                clearFailure({ key: suggestion.id });
                void primary.run();
              },
            }),
      second: openCheck ?? editText ?? reviewHistory,
      failure,
      isBusy: isActionBusy,
      stop,
      agentKind,
      menu: {
        target,
        pendingChoiceIds: choiceIds,
        isHeld: primary?.isDisabled === true || isPending || isChoicePending,
        isDisabled: isActionBusy,
        trackChoice: runner.trackChoiceFor({ suggestion, actions }),
      },
      foldedTarget: null,
    };
  };

  const baseActionsFor = ({ card }: CardParams): CardActions => {
    const { source } = card;
    switch (source.kind) {
      case 'owner':
        return source.owner.kind === 'rebase'
          ? stopActions({ card, owner: source.owner })
          : ownerActions({ owner: source.owner });
      case 'suggestion':
        return suggestionActions({ suggestion: source.suggestion });
      case 'auto':
        return autoActions({ card, target: source.target });
      default: {
        const exhaustive: never = source;
        return exhaustive;
      }
    }
  };

  const actionsFor = ({ card, isNarrow = false }: ActionsParams): CardActions => {
    const base = baseActionsFor({ card });
    const actions = isNarrow ? foldSecondVerb({ actions: base, sessionId }) : base;
    const inner = card.folded.map((folded) => ({
      folded,
      folds: baseActionsFor({ card: folded }),
    }));
    const verbs = inner.flatMap(({ folded, folds }): ReadonlyArray<FoldedVerb> =>
      folds.main === null ? [] : [foldedVerbOf({ card: folded, run: folds.main.run })],
    );
    const innerFailure = inner.find(({ folds }) => folds.failure !== null)?.folds.failure ?? null;
    return foldVerbs({
      actions: {
        ...actions,
        failure: actions.failure ?? innerFailure,
        isBusy: actions.isBusy || inner.some(({ folds }) => folds.isBusy),
      },
      sessionId,
      verbs,
    });
  };

  const isHidden = ({ card }: CardParams): boolean =>
    droppedIds.has(card.id) ||
    (card.source.kind === 'suggestion' && runner.notNowIds.has(card.source.suggestion.id));

  return { actionsFor, isHidden };
};
