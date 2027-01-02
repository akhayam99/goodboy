import { useEffect, useMemo, useRef, useState } from 'react';
import { PANE_RHYTHM, SkeletonText, cn } from '@goodboy/ui';
import { activeDecisionsNewestFirst } from '@goodboy/core/context';
import type { SessionId } from '@goodboy/types';
import {
  EMPTY_ARRAY,
  useAppStore,
  useSlotHistoryCount,
  useSummarizerStatus,
} from '../../../../store';
import type {
  ContextDrawerSection,
  ContextDrawerView,
} from '../../../../store/slices/drawer/state';
import { decisionChangesSince } from '../../../../store/slices/contextDrawer/decisionChangesSince';
import { selectContextBaseline } from '../../../../store/slices/contextDrawer/selectContextBaseline';
import { useLearningList } from '../../../../shared/hooks/useLearningList';
import { NAMES } from '../../../../shared/utils/names';
import { ROLE_SLOTS } from '../../../context/slotRouting';
import { CONTEXT_SECTION_SLOT } from '../../contextSectionSlots';
import { SHOWN_ROLES } from '../../roleVisibility';
import { ContextHead } from './ContextHead';
import { ContextLoadFailure } from './ContextLoadFailure';
import { ContextPart } from './ContextPart';
import type { ContextPartKey } from './contextPartKeyOf';
import { contextReadersOf, EVERYTHING } from './contextReadersOf';
import { contextReadOf } from './contextReadOf';
import { DecisionsSection } from './DecisionsSection';
import { ExplanationsSection } from './ExplanationsSection';
import { FilesPart } from './FilesPart';
import { GoalTab } from './GoalTab';
import { QuestionsPart } from './QuestionsPart';
import { RawDocumentEditor } from './RawDocumentEditor';
import { revealContextSection } from './revealContextSection';
import { SlotSourceActions } from './SlotSourceActions';
import { useContextBrief } from './useContextBrief';
import { useContextLoads } from './useContextLoads';
import { useContextParts } from './useContextParts';
import { usePendingRemovals } from './usePendingRemovals';
import { useReadOnLeave } from './useReadOnLeave';
import { useWriteContextSlot } from './useWriteContextSlot';
import { VersionsView } from './VersionsView';
import { WherePart } from './WherePart';

type ContextSlotSection = Exclude<ContextDrawerSection, 'explanations'>;

type SectionParams = {
  readonly section: ContextSlotSection;
};

type PartParams = {
  readonly part: ContextPartKey;
};

type Props = {
  readonly sessionId: SessionId;
  readonly section: ContextDrawerSection;
  readonly view: ContextDrawerView;
  readonly highlight?: ReadonlyArray<number>;
};

const READERS = contextReadersOf({ roles: SHOWN_ROLES, roleSlots: ROLE_SLOTS });

const WHERE_TITLE = 'Where it stands';

export const ContextDrawer = ({ sessionId, section, view, highlight = EMPTY_ARRAY }: Props) => {
  const { slots, goal, decisions, summary, files, questions, isLoading, hasFailed } =
    useContextParts({ sessionId });
  const isLocked = useSummarizerStatus(sessionId).status === 'running';
  const baseline = useAppStore((state) => selectContextBaseline({ state, sessionId }));
  const openContextDrawer = useAppStore((state) => state.openContextDrawer);
  const loadSessionSlots = useAppStore((state) => state.loadSessionSlots);
  const ledger = useAppStore((state) => state.sessionDecisions[sessionId]);
  const learnings = useAppStore((state) => state.sessionContextItems[sessionId] ?? EMPTY_ARRAY);
  const learningList = useLearningList({ items: learnings });
  const writeSlot = useWriteContextSlot({ sessionId });
  const goalHistory = useSlotHistoryCount(sessionId, CONTEXT_SECTION_SLOT.goal);
  const decisionsHistory = useSlotHistoryCount(sessionId, CONTEXT_SECTION_SLOT.decisions);
  const summaryHistory = useSlotHistoryCount(sessionId, CONTEXT_SECTION_SLOT.summary);
  const [readerKey, setReaderKey] = useState(EVERYTHING.key);
  const [rawSection, setRawSection] = useState<ContextSlotSection | null>(null);
  const removals = usePendingRemovals();
  const frameRef = useRef<HTMLDivElement>(null);

  const reader = READERS.find((candidate) => candidate.key === readerKey) ?? EVERYTHING;
  const read = useMemo(
    () => contextReadOf({ reader, slots, ...(ledger !== undefined && { decisions: ledger }) }),
    [reader, slots, ledger],
  );
  const changes = useMemo(
    () => decisionChangesSince({ ledger, since: baseline }),
    [baseline, ledger],
  );
  const activeCount = useMemo(
    () => activeDecisionsNewestFirst({ ledger: ledger ?? EMPTY_ARRAY }).length,
    [ledger],
  );
  const brief = useContextBrief({ sessionId, goal, decisions, summary });
  const versionsSection: ContextSlotSection = section === 'explanations' ? 'summary' : section;

  useContextLoads({ sessionId, hasLedger: ledger !== undefined });
  useReadOnLeave({ sessionId });

  useEffect(() => {
    setRawSection(null);
  }, [view]);

  useEffect(() => {
    if (view !== 'current') {
      return;
    }
    revealContextSection({ scroller: frameRef.current, section });
  }, [section, view]);

  const openVersions = ({ section }: SectionParams) =>
    openContextDrawer({ sessionId, section, view: 'versions' });

  const backToCurrent = () =>
    openContextDrawer({ sessionId, section: versionsSection, view: 'current' });

  const notFor = ({ part }: PartParams): string | null => (read.sent.has(part) ? null : reader.who);

  if (view === 'versions') {
    return (
      <VersionsView
        sessionId={sessionId}
        slotKey={CONTEXT_SECTION_SLOT[versionsSection]}
        back={{ label: `Back to ${NAMES.context}`, onBack: backToCurrent }}
        onBack={backToCurrent}
      />
    );
  }

  if (hasFailed) {
    return (
      <ContextLoadFailure title={NAMES.context} onRetry={() => void loadSessionSlots(sessionId)} />
    );
  }

  const isDecisionsShown =
    rawSection === 'decisions' || (ledger?.length ?? 0) > 0 || decisions.trim() !== '';
  const decisionsSection = (
    <DecisionsSection
      sessionId={sessionId}
      changes={changes}
      leftOut={read.leftOut.decisions}
      highlight={highlight}
      isLocked={isLocked}
      isRawEditing={rawSection === 'decisions'}
      sourceValue={decisions}
      onWriteSource={(next) => writeSlot({ section: 'decisions', next })}
      onCloseRawEditor={() => setRawSection(null)}
      pendingRemovals={removals.pending}
      onMarkRemoved={(number) => removals.mark({ number })}
      onUnmarkRemoved={(number) => removals.unmark({ number })}
      onClearRemovals={removals.clear}
      onOpenVersions={decisionsHistory > 0 ? () => openVersions({ section: 'decisions' }) : null}
    />
  );

  return (
    <div
      ref={frameRef}
      className={cn(
        '@container/context flex min-w-0 scroll-mt-default flex-col pt-default',
        PANE_RHYTHM.contextFrame,
      )}
    >
      <ContextHead
        sessionId={sessionId}
        readers={READERS}
        reader={reader}
        tokens={read.tokens}
        brief={brief}
        onRead={setReaderKey}
      />
      <div className="flex min-w-0 flex-col gap-section rounded-lg bg-subtle p-inset">
        <GoalTab
          sessionId={sessionId}
          value={goal}
          historyCount={goalHistory}
          isLoading={isLoading}
          isLocked={isLocked}
          notFor={notFor({ part: 'goal' })}
          onOpenVersions={() => openVersions({ section: 'goal' })}
        />
        {isLoading ? <SkeletonText lines={3} /> : null}
        {summary.trim() === '' && rawSection !== 'summary' ? null : (
          <ContextPart
            part="where"
            title={WHERE_TITLE}
            notFor={notFor({ part: 'where' })}
            menu={
              <SlotSourceActions
                label={WHERE_TITLE}
                isLocked={isLocked}
                historyCount={summaryHistory}
                onEdit={() => setRawSection('summary')}
                onOpenVersions={() => openVersions({ section: 'summary' })}
              />
            }
          >
            {rawSection === 'summary' ? (
              <RawDocumentEditor
                value={summary}
                label="Session summary source"
                onWrite={(next) => writeSlot({ section: 'summary', next })}
                onClose={() => setRawSection(null)}
              />
            ) : (
              <WherePart value={summary} leftOut={read.leftOut.where} />
            )}
          </ContextPart>
        )}
        {isDecisionsShown ? (
          <ContextPart
            part="decisions"
            title={NAMES.decisions}
            region="Decision records"
            count={activeCount}
            notFor={notFor({ part: 'decisions' })}
            menu={
              <SlotSourceActions
                label={NAMES.decisions}
                isLocked={isLocked}
                historyCount={decisionsHistory}
                onEdit={() => setRawSection('decisions')}
                onOpenVersions={() => openVersions({ section: 'decisions' })}
              />
            }
          >
            {decisionsSection}
          </ContextPart>
        ) : null}
        {files.length === 0 ? null : (
          <ContextPart
            part="files"
            title="Files changed"
            count={files.length}
            notFor={notFor({ part: 'files' })}
          >
            <FilesPart files={files} leftOut={read.leftOut.files} />
          </ContextPart>
        )}
        {questions.length === 0 ? null : (
          <ContextPart
            part="questions"
            title="Open questions"
            count={questions.length}
            notFor={notFor({ part: 'questions' })}
          >
            <QuestionsPart
              sessionId={sessionId}
              questions={questions}
              leftOut={read.leftOut.questions}
            />
          </ContextPart>
        )}
        {isDecisionsShown || isLoading || !read.sent.has('decisions') ? null : decisionsSection}
      </div>
      <ExplanationsSection list={learningList} />
    </div>
  );
};
