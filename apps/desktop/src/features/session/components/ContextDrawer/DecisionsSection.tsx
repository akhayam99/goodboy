import { replacedDecisionNumbersOf } from './replacedDecisionNumbersOf';
import { isRemovedByYou } from './isRemovedByYou';
import { revealDecisionRow } from './revealDecisionRow';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Undo2 } from '@goodboy/ui/icons';
import { ICON_SIZE, SkeletonText, FOCUS_RING, cn } from '@goodboy/ui';
import type { DecisionOp } from '@goodboy/core/context';
import type { AgentId, SessionDecision, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { classifyAgent, KIND_TO_ROLE, ROLE_LABEL } from '../../agent-kind';
import { type DecisionChangesSince } from '../../../../store/slices/contextDrawer/decisionChangesSince';
import { ContextCutLine } from './ContextCutLine';
import { decisionMarkOf } from './decisionMarkOf';
import { leftOutDecisionsOf } from './leftOutDecisionsOf';
import { decisionRowsOf } from './decisionRowsOf';
import { AddDecisionRow } from './AddDecisionRow';
import { ClosedDecisions, type ClosedFilter } from './ClosedDecisions';
import { ContextExpander } from './ContextExpander';
import { DecisionRowItem } from './DecisionRowItem';
import { landingLiveKey } from '../../../chat/reveal/landingLiveKey';
import { EnteringRow } from './EnteringRow';
import { RawDocumentEditor } from './RawDocumentEditor';
import { activeDecisionByline, shortDecisionByline } from './decisionByline';

const SHOWN = 12;
const HIGHLIGHT_MS = 1200;
const OPENED_HIGHLIGHT_MS = 2400;
const EMPTY_LEDGER: ReadonlyArray<SessionDecision> = [];
const NO_NUMBERS: ReadonlySet<number> = new Set();

type WriteParams = { readonly op: DecisionOp };
type NumberParams = { readonly number: number };

type Props = {
  readonly sessionId: SessionId;
  readonly changes: DecisionChangesSince;
  readonly leftOut: ReadonlyArray<string>;
  readonly highlight: ReadonlyArray<number>;
  readonly isLocked: boolean;
  readonly isRawEditing: boolean;
  readonly sourceValue: string;
  readonly onWriteSource: (next: string) => Promise<boolean>;
  readonly onCloseRawEditor: () => void;
  readonly pendingRemovals: ReadonlySet<number>;
  readonly onMarkRemoved: (number: number) => void;
  readonly onUnmarkRemoved: (number: number) => void;
  readonly onClearRemovals: () => void;
  readonly onOpenVersions: (() => void) | null;
};

export const DecisionsSection = ({
  sessionId,
  changes,
  leftOut,
  highlight,
  isLocked,
  isRawEditing,
  sourceValue,
  onWriteSource,
  onCloseRawEditor,
  pendingRemovals,
  onMarkRemoved,
  onUnmarkRemoved,
  onClearRemovals,
  onOpenVersions,
}: Props) => {
  const ledger = useAppStore((state) => state.sessionDecisions[sessionId]);
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId]);
  const loadSessionDecisions = useAppStore((state) => state.loadSessionDecisions);
  const applySessionDecisionOps = useAppStore((state) => state.applySessionDecisionOps);
  const reportError = useAppStore((state) => state.reportError);
  const [isAllShown, setIsAllShown] = useState(false);
  const [isClosedOpen, setIsClosedOpen] = useState(false);
  const [closedFilter, setClosedFilter] = useState<ClosedFilter>('removed');
  const [closedQuery, setClosedQuery] = useState('');
  const [openNumber, setOpenNumber] = useState<number | null>(null);
  const [highlighted, setHighlighted] = useState<ReadonlySet<number>>(NO_NUMBERS);
  const [highlightMs, setHighlightMs] = useState(HIGHLIGHT_MS);
  const rows = useRef(new Map<number, HTMLDivElement>());
  const revealed = useRef<ReadonlyArray<number> | null>(null);
  const firstNumbers = useRef<ReadonlySet<number> | null>(null);

  useEffect(() => {
    void loadSessionDecisions(sessionId);
  }, [loadSessionDecisions, sessionId]);

  useEffect(() => {
    if (highlighted.size === 0) {
      return;
    }
    const timer = window.setTimeout(() => setHighlighted(NO_NUMBERS), highlightMs);
    return () => window.clearTimeout(timer);
  }, [highlighted, highlightMs]);

  const hasLedger = ledger !== undefined;
  const decisions = ledger ?? EMPTY_LEDGER;
  const { activeRows, closed } = useMemo(
    () => decisionRowsOf({ decisions, pendingRemovals }),
    [decisions, pendingRemovals],
  );

  useEffect(() => {
    if (highlight.length === 0 || !hasLedger || revealed.current === highlight) {
      return;
    }
    const wanted = new Set(highlight);
    const closedWanted = closed.filter((row) => wanted.has(row.number));
    if (closedWanted.length > 0) {
      setIsClosedOpen(true);
      setClosedQuery('');
      const hasRemoved = closedWanted.some((row) => isRemovedByYou({ row }));
      const hasReplaced = closedWanted.some((row) => !isRemovedByYou({ row }));
      if (hasRemoved && !hasReplaced) {
        setClosedFilter('removed');
      }
      if (hasReplaced && !hasRemoved) {
        setClosedFilter('replaced');
      }
    }
    const [only = null] = highlight.length === 1 && closedWanted.length === 0 ? highlight : [];
    if (only !== null) {
      setOpenNumber(only);
    }
    if (activeRows.slice(SHOWN).some((row) => wanted.has(row.number))) {
      setIsAllShown(true);
    }
    setHighlightMs(OPENED_HIGHLIGHT_MS);
    setHighlighted(wanted);
    const frame = window.requestAnimationFrame(() => {
      revealed.current = highlight;
      revealDecisionRow({ rows: rows.current, numbers: wanted });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeRows, highlight, hasLedger, closed]);

  const agentNames = useMemo(
    () => new Map<AgentId, string>((agents ?? []).map((agent) => [agent.id, agent.name])),
    [agents],
  );
  const agentRoles = useMemo(
    () =>
      new Map<AgentId, string>(
        (agents ?? []).map((agent) => [
          agent.id,
          ROLE_LABEL[KIND_TO_ROLE[classifyAgent({ agent, override: null })]],
        ]),
      ),
    [agents],
  );
  const unread = useMemo(() => leftOutDecisionsOf({ leftOut }), [leftOut]);
  const firstUnread = activeRows.find((row) => unread.has(row.number))?.number ?? null;
  const replacedBy = useMemo(() => replacedDecisionNumbersOf({ decisions }), [decisions]);

  if (isRawEditing) {
    return (
      <RawDocumentEditor
        value={sourceValue}
        label="Decisions source"
        onWrite={onWriteSource}
        onClose={onCloseRawEditor}
      />
    );
  }

  if (ledger === undefined) {
    return <SkeletonText lines={2} />;
  }

  if (firstNumbers.current === null) {
    firstNumbers.current = new Set(ledger.map((row) => row.number));
  }
  const shownRows = isAllShown ? activeRows : activeRows.slice(0, SHOWN);
  const isCutHidden = firstUnread !== null && !shownRows.some((row) => row.number === firstUnread);
  const seenAtFirst = firstNumbers.current;
  const nowMs = Date.now();
  const actor = { author: 'user' as const, agentId: null, turnOrdinal: null };
  const write = async ({ op }: WriteParams): Promise<boolean> => {
    try {
      await applySessionDecisionOps({ sessionId, ops: [op], actor });
      return true;
    } catch (error: unknown) {
      void reportError({
        recovery: CHECK_STATE,
        title: "Couldn't save the decision",
        error,
        sessionId,
      });
      return false;
    }
  };
  const jumpTo = ({ number }: NumberParams) => {
    const isClosed = closed.some((row) => row.number === number);
    if (isClosed) {
      if (!isClosedOpen) {
        setIsClosedOpen(true);
      }
      setClosedQuery('');
      const row = closed.find((candidate) => candidate.number === number);
      if (row !== undefined) {
        setClosedFilter(isRemovedByYou({ row }) ? 'removed' : 'replaced');
      }
    }
    if (activeRows.slice(SHOWN).some((row) => row.number === number)) {
      setIsAllShown(true);
    }
    window.requestAnimationFrame(() => {
      revealDecisionRow({ rows: rows.current, numbers: [number] });
    });
    setHighlightMs(HIGHLIGHT_MS);
    setHighlighted(new Set([number]));
  };
  const refFor =
    ({ number }: NumberParams) =>
    (element: HTMLDivElement | null) => {
      if (element === null) {
        rows.current.delete(number);
        return;
      }
      rows.current.set(number, element);
    };
  const removeDecision = async ({ number }: NumberParams) => {
    const isSaved = await write({ op: { kind: 'withdraw', number, reason: null } });
    if (!isSaved) {
      return;
    }
    onMarkRemoved(number);
    setOpenNumber((current) => (current === number ? null : current));
  };
  const undoRemove = async ({ number }: NumberParams) => {
    const isSaved = await write({ op: { kind: 'restore', number } });
    if (isSaved) {
      onUnmarkRemoved(number);
    }
  };
  const undoAllRemovals = async () => {
    const numbers = [...pendingRemovals];
    if (numbers.length === 0) {
      return;
    }
    try {
      await applySessionDecisionOps({
        sessionId,
        ops: numbers.map((number) => ({ kind: 'restore' as const, number })),
        actor,
      });
      onClearRemovals();
    } catch (error: unknown) {
      void reportError({
        recovery: CHECK_STATE,
        title: "Couldn't restore the decisions",
        error,
        sessionId,
      });
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {activeRows.length === 0 ? null : (
        <div className="flex flex-col gap-2">
          {pendingRemovals.size < 2 ? null : (
            <div className="flex items-center gap-1 text-meta text-muted-foreground">
              <span>{`${pendingRemovals.size} decisions withdrawn`}</span>
              <span aria-hidden>·</span>
              <button
                type="button"
                onClick={() => void undoAllRemovals()}
                className={cn(
                  'inline-flex items-center gap-2 rounded-sm px-1 py-0.5 text-foreground hover:bg-hover',
                  FOCUS_RING,
                )}
              >
                <Undo2 size={ICON_SIZE.row} aria-hidden />
                Undo all
              </button>
            </div>
          )}
          <div className="flex flex-col gap-0.5">
            {shownRows.map((row) => (
              <EnteringRow key={row.id} isEntering={!seenAtFirst.has(row.number)}>
                <DecisionRowItem
                  number={row.number}
                  text={row.text}
                  liveKey={
                    row.agentId === null
                      ? null
                      : landingLiveKey({ scope: 'decisions', id: sessionId })
                  }
                  why={row.why}
                  byline={shortDecisionByline({ decision: row, agentNames: agentRoles, nowMs })}
                  detail={`Decision ${row.number} · ${activeDecisionByline({
                    decision: row,
                    agentNames,
                    replaces: replacedBy.get(row.number) ?? null,
                    nowMs,
                  })}`}
                  mark={decisionMarkOf({ row, changes })}
                  cutLine={
                    row.number === firstUnread ? (
                      <ContextCutLine count={unread.size} noun="decision" end="oldest" />
                    ) : null
                  }
                  isLeftOut={unread.has(row.number)}
                  previousText={row.rewordedAt === null ? null : row.previousText}
                  isLocked={isLocked}
                  isHighlighted={highlighted.has(row.number)}
                  isOpen={openNumber === row.number}
                  isRemoved={pendingRemovals.has(row.number)}
                  rowRef={refFor({ number: row.number })}
                  onToggleOpen={() =>
                    setOpenNumber((current) => (current === row.number ? null : row.number))
                  }
                  onReword={(text) =>
                    void write({ op: { kind: 'reword', number: row.number, text } })
                  }
                  onOpenVersions={onOpenVersions}
                  onRemove={() => void removeDecision({ number: row.number })}
                  onUndoRemove={() => void undoRemove({ number: row.number })}
                />
              </EnteringRow>
            ))}
          </div>
          {activeRows.length > SHOWN ? (
            <ContextExpander
              label={isAllShown ? 'Show fewer' : `${activeRows.length - SHOWN} more`}
              isOpen={isAllShown}
              onToggle={() => setIsAllShown(!isAllShown)}
            />
          ) : null}
          {isCutHidden ? <ContextCutLine count={unread.size} noun="decision" end="oldest" /> : null}
        </div>
      )}
      {closed.length === 0 ? null : (
        <ClosedDecisions
          rows={closed}
          changes={changes}
          agentNames={agentNames}
          highlighted={highlighted}
          isLocked={isLocked}
          isOpen={isClosedOpen}
          filter={closedFilter}
          query={closedQuery}
          rowRefOf={refFor}
          onToggle={() => setIsClosedOpen(!isClosedOpen)}
          onFilter={setClosedFilter}
          onSearch={setClosedQuery}
          onJump={jumpTo}
          onRestore={({ number }) => void write({ op: { kind: 'restore', number } })}
        />
      )}
      <AddDecisionRow
        isLocked={isLocked}
        onAdd={(text) => void write({ op: { kind: 'add', text } })}
      />
    </div>
  );
};
