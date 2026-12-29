import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import type { ConversationDecision } from '../../conversationDecision';
import type { DecisionAnswer, DecisionDesk } from '../../decisionDesk';
import type { DecisionList } from '../../decisionListContext';
import { orderedDecisionsOf } from '../../orderedDecisionsOf';
import { DecisionPast } from '../../components/DecisionPast';

type Params = {
  readonly desk: DecisionDesk;
  readonly decisions: ReadonlyArray<ConversationDecision>;
  readonly wantedId?: string | null;
};

type Result = Readonly<{
  list: DecisionList;
  insertions: ReadonlyArray<TranscriptInsertion>;
}>;

type Past = Readonly<{
  id: string;
  beforeMs: number;
  question: string;
  answer: DecisionAnswer;
}>;

type BeforeParams = {
  readonly decision: ConversationDecision;
};

const beforeMsOf = ({ decision }: BeforeParams): number | null =>
  decision.beforeMs === undefined ? decision.askedAtMs : decision.beforeMs;

const NO_PAST: ReadonlyArray<Past> = [];

export const useDecisionRows = ({ desk, decisions, wantedId = null }: Params): Result => {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [past, setPast] = useState(NO_PAST);
  const shown = useRef<ReadonlyMap<string, number | null>>(new Map());
  const ordered = useMemo(() => orderedDecisionsOf({ decisions }), [decisions]);

  useLayoutEffect(() => {
    const previous = shown.current;
    shown.current = new Map(ordered.map((decision) => [decision.id, beforeMsOf({ decision })]));
    for (const id of shown.current.keys()) {
      if (!previous.has(id)) {
        desk.forget({ id });
      }
    }
    const gone = [...previous].flatMap(([id, beforeMs]): ReadonlyArray<Past> => {
      const recalled = shown.current.has(id) ? null : desk.recall({ id });
      if (recalled === null || recalled.answer === null || recalled.told.hasOwnFold) {
        return [];
      }
      const { told, toldAtMs, answer } = recalled;
      return [{ id, beforeMs: beforeMs ?? toldAtMs, question: told.question, answer }];
    });
    setPast((current) => {
      const kept = current.filter((entry) => !shown.current.has(entry.id));
      return gone.length === 0 && kept.length === current.length ? current : [...kept, ...gone];
    });
  }, [desk, ordered]);

  useLayoutEffect(() => {
    if (wantedId !== null) {
      setChosenId(wantedId);
    }
  }, [wantedId]);

  const waiting = ordered.filter((decision) => decision.isSending !== true);
  const openId = waiting.some((decision) => decision.id === chosenId)
    ? chosenId
    : (waiting[0]?.id ?? null);
  const choose = useCallback<DecisionList['choose']>(({ id }) => setChosenId(id), []);
  const list = useMemo(
    (): DecisionList => ({ openId, count: waiting.length, choose }),
    [openId, waiting.length, choose],
  );
  const insertions = useMemo(
    (): ReadonlyArray<TranscriptInsertion> => [
      ...past.map((entry) => ({
        key: `decision-past:${entry.id}`,
        beforeMs: entry.beforeMs,
        node: <DecisionPast id={entry.id} question={entry.question} answer={entry.answer} />,
      })),
      ...ordered.flatMap((decision): ReadonlyArray<TranscriptInsertion> =>
        decision.node === null
          ? []
          : [
              {
                key: `decision:${decision.id}`,
                beforeMs: beforeMsOf({ decision }),
                node: decision.node,
              },
            ],
      ),
    ],
    [ordered, past],
  );
  return { list, insertions };
};
