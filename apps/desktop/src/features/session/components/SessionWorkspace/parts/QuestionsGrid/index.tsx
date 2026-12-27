import { useState, type ReactElement } from 'react';
import type { Agent, AgentId, OpenQuestionId, SessionId } from '@goodboy/types';
import { Button, ListGrid, ListGridGroup } from '@goodboy/ui';
import { useNow } from '../../../../../../shared/hooks/useNow';
import { countNoun } from '../../../../../../shared/utils/countNoun';
import { NAMES } from '../../../../../../shared/utils/names';
import type { AgentKind } from '../../../../agent-kind';
import { questionMetaOf } from '../questionMetaOf';
import type { QuestionGroups, QuestionRow } from '../questionsLensModel';
import { QuestionsGridRow } from './QuestionsGridRow';
import { questionRunLine } from './questionRunLine';
import { QUESTIONS_GRID_COLUMNS } from './questionsGridColumns';
import { useFocusFirstWaiting } from './useFocusFirstWaiting';

type OpenQuestionParams = {
  readonly questionId: OpenQuestionId;
};

type Props = {
  readonly sessionId: SessionId;
  readonly groups: QuestionGroups;
  readonly waits: ReadonlyArray<ReactElement>;
  readonly agents: ReadonlyArray<Agent>;
  readonly kindOverrides: Readonly<Record<AgentId, AgentKind>>;
  readonly onOpen: (params: OpenQuestionParams) => void;
};

type RowsParams = {
  readonly rows: ReadonlyArray<QuestionRow>;
};

const WAITING = 'What waits for you';

const ANSWERED_ID = 'answered-questions';

export const QuestionsGrid = ({
  sessionId,
  groups,
  waits,
  agents,
  kindOverrides,
  onOpen,
}: Props) => {
  const now = useNow(30_000);
  const [isAnsweredShown, setIsAnsweredShown] = useState(false);
  const waitingCount = groups.waiting.length + waits.length;
  useFocusFirstWaiting({ waiting: groups.waiting });

  const rowsOf = ({ rows }: RowsParams) =>
    rows.map((row) => {
      const meta = questionMetaOf({ row, agents, kindOverrides, now });
      return (
        <QuestionsGridRow
          key={row.question.id}
          sessionId={sessionId}
          row={row}
          runLine={questionRunLine({ askerKind: meta.askerKind, runName: meta.runName })}
          age={meta.age}
          actionLabel={row.kind === 'waiting' ? 'Answer' : undefined}
          onOpen={() => onOpen({ questionId: row.question.id })}
        />
      );
    });

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {waitingCount === 0 ? null : (
        <ListGrid label={WAITING} columns={QUESTIONS_GRID_COLUMNS} isGrouped>
          <ListGridGroup headingLevel={2} label={NAMES.needsYou} count={waitingCount}>
            {rowsOf({ rows: groups.waiting })}
            {waits}
          </ListGridGroup>
        </ListGrid>
      )}
      {groups.answered.length === 0 ? null : (
        <Button
          variant="quiet"
          size="xs"
          isFlush
          className="self-start"
          aria-expanded={isAnsweredShown}
          aria-controls={ANSWERED_ID}
          onClick={() => setIsAnsweredShown(!isAnsweredShown)}
        >
          {`${countNoun({ count: groups.answered.length, one: 'question' })} answered`}
        </Button>
      )}
      <div id={ANSWERED_ID} hidden={!isAnsweredShown}>
        {isAnsweredShown ? (
          <ListGrid label="Answered questions" columns={QUESTIONS_GRID_COLUMNS}>
            {rowsOf({ rows: groups.answered })}
          </ListGrid>
        ) : null}
      </div>
    </div>
  );
};
