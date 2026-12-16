import type { Agent, Session } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { countNoun } from '../../../shared/utils/countNoun';
import { formatAge } from '../../../shared/utils/time/formatAge';
import type { Answer, AnswerTarget } from '../answer';
import { answerOf } from './answerOf';

type Params = {
  readonly state: AppStore;
  readonly session: Session;
  readonly now: number;
};

type AgentParams = {
  readonly agent: Agent;
};

type SummaryParams = {
  readonly text: string;
};

const MAX_HEADLINE = 140;

const finishedAtOf = ({ agent }: AgentParams): number => {
  const at = Date.parse(agent.lastFinishedAt ?? agent.completedAt ?? '');
  return Number.isFinite(at) ? at : 0;
};

const summarySentenceOf = ({ text }: SummaryParams): string => {
  const line = text.trim().split('\n')[0] ?? '';
  const end = line.search(/[.!?](\s|$)/);
  const sentence = end < 0 ? line : line.slice(0, end + 1);
  return sentence.length <= MAX_HEADLINE ? sentence : `${sentence.slice(0, MAX_HEADLINE - 3)}...`;
};

export const lastChangeAnswerOf = ({ state, session, now }: Params): Answer => {
  const last = (state.sessionPhaseRuns[session.id] ?? [])
    .filter((agent) => agent.deletedAt == null && finishedAtOf({ agent }) > 0)
    .sort((a, b) => finishedAtOf({ agent: b }) - finishedAtOf({ agent: a }))[0];
  const target: AnswerTarget = { kind: 'session', sessionId: session.id };
  if (last === undefined) {
    return answerOf({ headline: `Nothing finished yet in ${session.goal}`, now, target });
  }
  const files = (state.turnFiles[session.id] ?? []).at(-1)?.paths.length ?? 0;
  const age = formatAge({ from: finishedAtOf({ agent: last }), now });
  const summary = last.outputSummary ?? '';
  return answerOf({
    headline:
      summary.trim() === '' ? `${last.name} finished ${age}` : summarySentenceOf({ text: summary }),
    now,
    facts: [
      { label: 'Session', value: session.goal },
      { label: 'Agent', value: last.name },
      { label: 'Finished', value: age },
      ...(files === 0
        ? []
        : [{ label: 'Files changed', value: countNoun({ count: files, one: 'file' }) }]),
    ],
    target,
  });
};
