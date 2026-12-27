import { Button } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore, useSessionOpenQuestions } from '../../../../../store';
import { actionIntentOf } from '../../../../actions/actionIntentOf';
import { ROW_ACTION_LABEL } from '../../../../workTreeModel/rowActionLabels';
import { openQuestion } from '../../../openQuestion';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly isFirst: boolean;
};

export const RunGraphAnswer = ({ sessionId, agentId, isFirst }: Props) => {
  const questions = useSessionOpenQuestions(sessionId);
  const question = questions.find(
    (candidate) => candidate.status === 'open' && candidate.createdByAgentId === agentId,
  );
  if (question === undefined) {
    return null;
  }
  return (
    <Button
      variant={isFirst ? 'primary' : 'secondary'}
      size="sm"
      {...(!isFirst && { intent: actionIntentOf({ verb: 'answer' }) })}
      onClick={() =>
        openQuestion({ state: useAppStore.getState(), sessionId, questionId: question.id })
      }
    >
      {ROW_ACTION_LABEL.answer}
    </Button>
  );
};
