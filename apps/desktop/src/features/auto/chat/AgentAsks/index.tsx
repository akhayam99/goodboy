import { useEffect, useRef, useState } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { OpenQuestionRow } from '../../../chat/openQuestionSurfaces';
import { PermissionRequestCard } from '../../../permissions/permissionSurfaces';
import type { AgentAsks as Asks } from '../../../../store/hooks/useAgentAsks';
import { AnsweredPermission } from './AnsweredPermission';
import { AnsweredQuestion } from './AnsweredQuestion';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly asks: Asks;
  readonly isAnswerShown: boolean;
};

type GoneParams = {
  readonly before: Asks;
  readonly now: Asks;
};

type Gone = Readonly<{
  permission: Asks['permissions'][number] | null;
  question: Asks['questions'][number] | null;
}>;

const NOTHING: Gone = { permission: null, question: null };

const goneOf = ({ before, now }: GoneParams): Gone | null => {
  const permission = before.permissions.find(
    ({ item }) => !now.permissions.some((ask) => ask.item.toolUseId === item.toolUseId),
  );
  if (permission !== undefined) {
    return { permission, question: null };
  }
  const question = before.questions.find(({ id }) => !now.questions.some((ask) => ask.id === id));
  return question === undefined ? null : { permission: null, question };
};

export const AgentAsks = ({ sessionId, agentId, asks, isAnswerShown }: Props) => {
  const before = useRef(asks);
  const [gone, setGone] = useState(NOTHING);
  useEffect(() => {
    const next = goneOf({ before: before.current, now: asks });
    before.current = asks;
    if (next !== null) {
      setGone(next);
    }
  }, [asks]);
  return (
    <>
      {isAnswerShown && gone.permission !== null ? (
        <AnsweredPermission
          key={gone.permission.item.toolUseId}
          sessionId={sessionId}
          agentId={gone.permission.agentId}
          item={gone.permission.item}
        />
      ) : null}
      {isAnswerShown && gone.question !== null ? (
        <AnsweredQuestion sessionId={sessionId} questionId={gone.question.id} />
      ) : null}
      {asks.permissions.map((ask) => (
        <PermissionRequestCard
          key={ask.item.toolUseId}
          item={ask.item}
          sessionId={sessionId}
          agentId={ask.agentId}
          isDocked
          look="row"
          isOtherAgent={ask.agentId !== agentId}
        />
      ))}
      {asks.questions.map((question) => (
        <OpenQuestionRow
          key={question.id}
          question={question}
          sessionId={sessionId}
          isDocked
          look="row"
        />
      ))}
    </>
  );
};
