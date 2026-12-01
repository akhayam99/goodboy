import { useEffect, useMemo, useState } from 'react';
import type { OpenQuestion, Session } from '@goodboy/types';
import { Button, ICON_SIZE, ListGrid } from '@goodboy/ui';
import { ChevronDown, ChevronRight } from '@goodboy/ui/icons';
import { useNow } from '../../../../../shared/hooks/useNow';
import { useRowReturn } from '../../../../../shared/hooks/useRowReturn';
import { useAppStore } from '../../../../../store';
import { branchRunNeedOf } from '../../../branchRunNeedOf';
import type { BranchGroup } from '../../../branchGroupsOf';
import { openQuestion } from '../../../openQuestion';
import type { SessionRun } from '../../../sessionRunsOf';
import { branchGroupRunsOf } from '../../SessionWorkspace/parts/RunsGrid/branchGroupRunsOf';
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

const WORK_LABEL = 'Runs on this branch';

export const BranchWorkRuns = ({ session, group, questions, onLeave }: Props) => {
  const sessionId = session.id;
  const now = useNow(30_000);
  const verbPress = useRunVerbPress({ sessionId });
  const [isFinishedOpen, setIsFinishedOpen] = useState(false);
  const { active, finished } = useMemo(() => branchGroupRunsOf({ runs: group.runs }), [group.runs]);
  const rowKeyOf = ({ run }: RowParams): string => `${group.key}/${run.id}`;
  const rowIds = useMemo(
    () => [...active, ...finished].map((run) => `${group.key}/${run.id}`),
    [active, finished, group.key],
  );
  const { remember, returnRowId } = useRowReturn({
    listKey: 'branch-work-runs',
    rowIds,
    rowAttribute: 'data-row-key',
  });
  const isReturnFinished =
    returnRowId !== null && finished.some((run) => rowKeyOf({ run }) === returnRowId);

  useEffect(() => {
    if (isReturnFinished) {
      setIsFinishedOpen(true);
    }
  }, [isReturnFinished]);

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

  const Chevron = isFinishedOpen ? ChevronDown : ChevronRight;

  return (
    <ListGrid label={WORK_LABEL} columns={BRANCH_WORK_COLUMNS}>
      {active.map((run) => renderRow({ run }))}
      {finished.length === 0 ? null : (
        <li className="col-span-full flex h-8 items-center">
          <Button
            variant="quiet"
            size="xs"
            aria-expanded={isFinishedOpen}
            onClick={() => setIsFinishedOpen((wasOpen) => !wasOpen)}
          >
            <Chevron size={ICON_SIZE.row} aria-hidden />
            {isFinishedOpen ? 'Hide finished' : `${finished.length} finished`}
          </Button>
        </li>
      )}
      {isFinishedOpen ? finished.map((run) => renderRow({ run })) : null}
    </ListGrid>
  );
};
