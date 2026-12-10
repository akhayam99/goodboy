import { ListGridRow, StateDot } from '@goodboy/ui';
import type { Agent, SessionId } from '@goodboy/types';
import { agentPlace, useAppStore, useSessionOpenQuestions } from '../../../../../store';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import { agentStateOf } from '../../../../workTreeModel/agentStateOf';
import { agentKindPalette, classifyAgent } from '../../../agent-kind';
import { leadAgentTimeOf } from './leadAgentTimeOf';

type Props = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
  readonly title: string | null;
  readonly now: number;
  readonly onOpen?: () => void;
};

export const LeadAgentRow = ({ sessionId, agent, title, now, onOpen }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const override = useAppStore((state) => state.agentKindOverride[agent.id] ?? null);
  const turn = useAppStore((state) => state.agentTurnState[agent.id]);
  const questions = useSessionOpenQuestions(sessionId);
  const state = agentStateOf({
    agent,
    turn,
    openQuestions: questions.filter(
      (question) => question.status === 'open' && question.createdByAgentId === agent.id,
    ),
  });
  const role = agentKindPalette({ kind: classifyAgent({ agent, override }) }).label;
  const line = title ?? (agent.name === '' ? role : agent.name);
  const at = leadAgentTimeOf({ agent });
  return (
    <ListGridRow
      rowKey={agent.id}
      ariaLabel={`Open ${line}, ${role}, ${state.word}`}
      onSelect={() => {
        navigate({ to: agentPlace({ sessionId, agentId: agent.id }) });
        onOpen?.();
      }}
      cells={[
        <StateDot state={state.dot} label={state.word} isLive={state.dot === 'running'} />,
        line,
        state.word,
        at === null ? '' : formatAge({ from: new Date(at).toISOString(), now }),
      ]}
    />
  );
};
