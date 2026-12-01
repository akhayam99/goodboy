import { useEffect, useMemo, useState } from 'react';
import type { OpenQuestion, Session } from '@goodboy/types';
import { Button, ICON_SIZE, ListGrid } from '@goodboy/ui';
import { ChevronDown, ChevronRight } from '@goodboy/ui/icons';
import { useNow } from '../../../../../shared/hooks/useNow';
import { useRowReturn } from '../../../../../shared/hooks/useRowReturn';
import { useAppStore } from '../../../../../store';
import { branchRunNeedOf } from '../../../branchRunNeedOf';
import type { BranchGroup } from '../../../branchGroupsOf';
import { branchGroupRunsOf } from '../../../branchGroupRunsOf';
import { openQuestion } from '../../../openQuestion';
import type { SessionRun } from '../../../sessionRunsOf';
import { openSessionRun } from '../../SessionWorkspace/parts/RunsGrid/openSessionRun';
import { useRunVerbPress } from '../../SessionWorkspace/parts/RunsGrid/useRunVerbPress';
import { BRANCH_WORK_COLUMNS } from '../branchWorkColumns';
import { BranchWorkRunRow } from '../BranchWorkRunRow';

type Props = {
  readonly session: Session;
  readonly group: BranchGroup;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly onLeave: () => void;
};

type RowParams = {
  readonly run: SessionRun;
};

type FoldParams = {
  readonly runs: ReadonlyArray<SessionRun>;
  readonly isOpen: boolean;
  readonly word: string;
  readonly onToggle: () => void;
};

const WORK_LABEL = 'Runs on this branch';

export const BranchWorkRuns = ({ session, group, questions, onLeave }: Props) => {
  const sessionId = session.id;
  const now = useNow(30_000);
  const verbPress = useRunVerbPress({ sessionId });
  const [isFinishedOpen, setIsFinishedOpen] = useState(false);
  const [isArchivedOpen, setIsArchivedOpen] = useState(false);
  const { active, finished, archived } = useMemo(
    () => branchGroupRunsOf({ runs: group.runs }),
    [group.runs],
  );
  const rowKeyOf = ({ run }: RowParams): string => `${group.key}/${run.id}`;
  const rowIds = useMemo(
    () => [...active, ...finished, ...archived].map((run) => `${group.key}/${run.id}`),
    [active, finished, archived, group.key],
  );
  const { remember, returnRowId } = useRowReturn({
    listKey: 'branch-work-runs',
    rowIds,
    rowAttribute: 'data-row-key',
  });
  const isReturnFinished =
    returnRowId !== null && finished.some((run) => rowKeyOf({ run }) === returnRowId);
  const isReturnArchived =
    returnRowId !== null && archived.some((run) => rowKeyOf({ run }) === returnRowId);

  useEffect(() => {
    if (isReturnFinished) {
      setIsFinishedOpen(true);
    }
  }, [isReturnFinished]);

  useEffect(() => {
    if (isReturnArchived) {
      setIsArchivedOpen(true);
    }
  }, [isReturnArchived]);

  const renderRow = ({ run }: RowParams) => {
    const rowKey = rowKeyOf({ run });
    const need = branchRunNeedOf({ run, questions });
    const open = () => {
      remember({ rowId: rowKey });
      openSessionRun({ sessionId, run });
      onLeave();
    };
    const answer = () => {
      if (need?.kind !== 'answer') {
        return;
      }
      remember({ rowId: rowKey });
      openQuestion({ state: useAppStore.getState(), sessionId, questionId: need.question.id });
      onLeave();
    };
    return (
      <BranchWorkRunRow
        key={rowKey}
        session={session}
        run={run}
        rowKey={rowKey}
        need={need}
        now={now}
        isVerbBusy={verbPress.isBusy({ run })}
        onOpen={open}
        onAnswer={answer}
        onVerb={() => verbPress.press({ run })}
      />
    );
  };

  const renderFold = ({ runs, isOpen, word, onToggle }: FoldParams) => {
    if (runs.length === 0) {
      return null;
    }
    const Chevron = isOpen ? ChevronDown : ChevronRight;
    return (
      <>
        <li className="col-span-full flex h-8 items-center">
          <Button variant="quiet" size="xs" aria-expanded={isOpen} onClick={onToggle}>
            <Chevron size={ICON_SIZE.row} aria-hidden />
            {isOpen ? `Hide ${word}` : `${runs.length} ${word}`}
          </Button>
        </li>
        {isOpen ? runs.map((run) => renderRow({ run })) : null}
      </>
    );
  };

  return (
    <ListGrid label={WORK_LABEL} columns={BRANCH_WORK_COLUMNS}>
      {active.map((run) => renderRow({ run }))}
      {renderFold({
        runs: finished,
        isOpen: isFinishedOpen,
        word: 'finished',
        onToggle: () => setIsFinishedOpen((wasOpen) => !wasOpen),
      })}
      {renderFold({
        runs: archived,
        isOpen: isArchivedOpen,
        word: 'archived',
        onToggle: () => setIsArchivedOpen((wasOpen) => !wasOpen),
      })}
    </ListGrid>
  );
};
