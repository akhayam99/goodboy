import { useCallback, useEffect, useMemo, useRef } from 'react';
import { PageColumn, ScrollFade, useEscapeLayer } from '@goodboy/ui';
import type { Agent, AgentId, Session } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore, useSessionOpenQuestions } from '../../../../../store';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { useHeldValue } from '../../../../../shared/hooks/useHeldValue';
import { usePointerHold } from '../../../../../shared/hooks/usePointerHold';
import { useRowFocusKeys } from '../../../../../shared/hooks/useRowFocusKeys';
import { AutoWorkTime } from '../../../../auto/chat/AutoWorkTime';
import type { RunGraphModel } from '../../../../auto/graph/runGraphTypes';
import { useTranscriptLoad } from '../../../../../shared/hooks/useTranscriptLoad';
import type { RunView } from '../../../hooks/useRunView';
import { groupedBy } from '../../../work/groupedBy';
import { rowConditionOf } from '../../../work/rowConditionOf';
import { useRequestEntries } from '../../../hooks/useRequestEntries';
import { workTallyOf, type WorkTarget } from '../../../work/workTallyOf';
import { RunEntry } from './RunEntry';
import { RunSentence } from './RunSentence';
import { foldKeysOfRow } from './foldKeysOfRow';
import { isNewDayOf } from './isNewDayOf';
import { runFoldKeys } from './runFoldKeys';
import type { RunPage } from './runPageTypes';
import { useHeadJump } from './useHeadJump';
import { useRunFolds } from './useRunFolds';
import { useSteadyScroll } from './useSteadyScroll';
import { usualModelOf } from './usualModelOf';
import { questionsByAgentOf } from '../../../work/questionsByAgentOf';
import { settledKeysOf } from './settledKeysOf';

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly view: AutoTreeView;
  readonly model: RunGraphModel;
  readonly runView: RunView;
  readonly leadPhrase: string | null;
};

type RowParams = {
  readonly rowKey: string;
};

type GoParams = {
  readonly wordKey: string;
  readonly targets: ReadonlyArray<WorkTarget>;
};

type Press = Readonly<{
  wordKey: string;
  turn: number;
}>;

export const RunGraph = ({ session, agent, view, model, runView, leadPhrase }: Props) => {
  const { graph, events } = model;
  const { openKey, storyAgentId, requestIndex, showChat } = runView;
  useTranscriptLoad({
    sessionId: session.id,
    agentId: agent.id,
    isActive: true,
    isSelecting: true,
  });
  const entries = useRequestEntries({ sessionId: session.id, view, graph });
  const agents = useAppStore((state) => state.sessionPhaseRuns[session.id] ?? EMPTY_ARRAY);
  const questions = useSessionOpenQuestions(session.id);
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<Press | null>(null);
  const hold = usePointerHold();
  const addressedKey =
    storyAgentId === null ? null : (graph.rowKeyByAgentId.get(storyAgentId) ?? null);
  const wantedKey = openKey ?? addressedKey;
  const storyKey = wantedKey !== null && graph.rowByKey.has(wantedKey) ? wantedKey : null;
  const addressedIndex =
    addressedKey === null ? null : (graph.rowByKey.get(addressedKey)?.requestIndex ?? null);
  const openByDefault = useMemo(
    () =>
      new Set(
        entries
          .filter(
            ({ index, isLive }) =>
              isLive || entries.length === 1 || index === requestIndex || index === addressedIndex,
          )
          .map(({ index }) => runFoldKeys.entry({ index })),
      ),
    [addressedIndex, entries, requestIndex],
  );
  const folds = useRunFolds({ runView, openByDefault, storyKey });
  const { hitKey, jumpTo } = useHeadJump({ rootRef: contentRef, items: entries, folds });
  const settled = useMemo(() => settledKeysOf({ entries }), [entries]);
  const settledKeys = useHeldValue({ value: settled, isHeld: hold.isHeld });
  const parts = useMemo(
    () => workTallyOf({ entries, leadStoppedBy: agent.stoppedBy ?? null }),
    [agent.stoppedBy, entries],
  );
  const onShowRow = useCallback(
    ({ rowKey }: RowParams) => {
      const row = graph.rowByKey.get(rowKey);
      if (row === undefined) {
        return;
      }
      const entryKey = runFoldKeys.entry({ index: row.requestIndex });
      const entry = entries.find(({ index }) => index === row.requestIndex);
      folds.show({
        storyKey: rowKey,
        foldKeys: entry === undefined ? [entryKey] : foldKeysOfRow({ entry, entryKey, rowKey }),
      });
      jumpTo({ key: rowKey });
    },
    [entries, folds, graph, jumpTo],
  );
  const onGo = useCallback(
    ({ wordKey, targets }: GoParams) => {
      const last = pressRef.current;
      const turn = last?.wordKey === wordKey ? (last.turn + 1) % targets.length : 0;
      const target = targets[turn];
      if (target === undefined) {
        return;
      }
      pressRef.current = { wordKey, turn };
      const entryKey = runFoldKeys.entry({ index: target.entryIndex });
      folds.show({ storyKey, foldKeys: [entryKey] });
      jumpTo({ key: target.rowKey ?? entryKey });
    },
    [folds, jumpTo, storyKey],
  );
  useEffect(() => {
    const key =
      addressedKey ?? (requestIndex === null ? null : runFoldKeys.entry({ index: requestIndex }));
    if (key !== null) {
      jumpTo({ key });
    }
  }, [addressedKey, jumpTo, requestIndex]);
  useEscapeLayer(() => folds.setStory({ storyKey: null }), storyKey !== null);
  useRowFocusKeys({ containerRef: contentRef, rowSelector: '[data-run-head]' });
  useSteadyScroll({ viewportRef, contentRef, isLive: entries.at(-1)?.isLive === true });
  const questionByAgentId = useMemo(() => questionsByAgentOf({ questions }), [questions]);
  const firstAskerId =
    entries
      .flatMap(({ rows }) => rows)
      .find(
        ({ row }) =>
          row.agentId !== null &&
          rowConditionOf({ row }) === 'needsYou' &&
          questionByAgentId.has(row.agentId),
      )?.row.agentId ?? null;
  const page = useMemo(
    (): RunPage => ({
      scope: '',
      session,
      lead: agent,
      view,
      graph,
      events,
      delegationById: new Map(view.delegations.map((delegation) => [delegation.id, delegation])),
      agentById: new Map<AgentId, Agent>(agents.map((one) => [one.id, one])),
      questionByAgentId,
      unansweredByAgentId: groupedBy({
        items: view.unanswered ?? EMPTY_ARRAY,
        keyOf: ({ item }) => item.agentId,
      }),
      firstAskerId,
      usualModel: usualModelOf({ rows: graph.rows }),
      leadPhrase,
      storyKey,
      hitKey,
      settledKeys,
      folds,
      onShowRow,
      onShowChat: showChat,
    }),
    [
      agent,
      agents,
      events,
      firstAskerId,
      folds,
      graph,
      hitKey,
      leadPhrase,
      onShowRow,
      questionByAgentId,
      session,
      settledKeys,
      showChat,
      storyKey,
      view,
    ],
  );
  return (
    <ScrollFade className="min-h-0 flex-1" fadeFrom="background" viewportRef={viewportRef}>
      <AutoWorkTime session={session}>
        <PageColumn width="measure" className="pt-default pb-section">
          <div
            ref={contentRef}
            data-run-graph={agent.id}
            className="@container/agents flex flex-col gap-default"
          >
            {parts.length === 0 ? null : <RunSentence parts={parts} onGo={onGo} />}
            <ol
              {...hold.handlers}
              aria-label="Requests"
              data-run-entries=""
              className="flex min-w-0 flex-col gap-default"
            >
              {entries.map((entry, position) => (
                <RunEntry
                  key={entry.key}
                  entry={entry}
                  isLast={position === entries.length - 1}
                  isNewDay={isNewDayOf({
                    atMs: entry.atMs,
                    beforeMs: entries[position - 1]?.atMs ?? Date.now(),
                  })}
                  page={page}
                />
              ))}
            </ol>
          </div>
        </PageColumn>
      </AutoWorkTime>
    </ScrollFade>
  );
};
