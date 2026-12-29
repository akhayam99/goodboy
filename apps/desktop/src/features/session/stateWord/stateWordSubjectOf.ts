import type { Agent, AgentId, Session, SessionStageInfo } from '@goodboy/types';
import { askedQuestionsOf } from '../../../store/slices/open-questions/held/askedQuestionsOf';
import { cachedBranchFactsOf } from '../../../store/slices/session-view/cachedBranchFactsOf';
import { waitingLendsOf } from '../../../store/slices/browser-lend/waitingLendsOf';
import type { AppState } from '../../../store/types';
import { sentenceCase } from '../../../shared/utils/sentenceCase';
import { lendWaitingTextOf } from '../../browser/lendWords';
import { questionParts } from '../../context/questionParts';
import { isSlackDraftWaiting } from '../../integrations/slack/isSlackDraftWaiting';
import { openPermissionAsksOf } from '../../permissions/openPermissionAsksOf';
import { permissionSubjectOf } from '../../permissions/permissionSubjectOf';
import { agentNounOf } from '../agentNounOf';
import { attentionAgentsOf } from '../attentionAgentsOf';
import { waitingQuestionsOf } from '../waitingQuestionsOf';
import { runningAgentsOf } from './runningAgentsOf';

type Params = {
  readonly state: AppState;
  readonly session: Session;
  readonly info: SessionStageInfo;
};

export type StateWordSubject = Readonly<{
  title: string;
  text: string | null;
  at: string | null;
  agentId: AgentId | null;
  moreCount: number;
}>;

type AgentSubjectParams = {
  readonly state: AppState;
  readonly agents: ReadonlyArray<Agent>;
  readonly text?: string | null | undefined;
  readonly at?: string | null | undefined;
};

type AgentParams = {
  readonly state: AppState;
  readonly agent: Agent;
};

const agentSubjectOf = ({
  state,
  agents,
  text,
  at,
}: AgentSubjectParams): StateWordSubject | null => {
  const [agent] = agents;
  if (agent === undefined) {
    return null;
  }
  return {
    title: agentNounOf({ state, agent }),
    text: text ?? agent.name,
    at: at ?? null,
    agentId: agent.id,
    moreCount: agents.length - 1,
  };
};

const askedCallOf = ({ state, agent }: AgentParams): string | null => {
  const [ask] = openPermissionAsksOf({
    events: state.transcripts[agent.id] ?? [],
    turnState: state.agentTurnState[agent.id],
  });
  return ask === undefined
    ? null
    : (permissionSubjectOf({ toolName: ask.toolName, input: ask.input }) ?? ask.toolName);
};

const blockedAtOf = ({ state, agent }: AgentParams): string | null => {
  const turn = state.agentTurnState[agent.id];
  return turn?.kind === 'blocked' ? turn.blockedAt : null;
};

const errorAtOf = ({ state, agent }: AgentParams): string | null => {
  const turn = state.agentTurnState[agent.id];
  return turn?.kind === 'error' ? turn.failedAt : (agent.completedAt ?? null);
};

const errorTextOf = ({ state, agent }: AgentParams): string | null => {
  const turn = state.agentTurnState[agent.id];
  return turn?.kind === 'error' ? turn.message : null;
};

const questionSubjectOf = ({ state, session }: Params): StateWordSubject | null => {
  const agents = state.sessionPhaseRuns[session.id] ?? [];
  const waiting = waitingQuestionsOf({
    questions: askedQuestionsOf({ state, sessionId: session.id }),
    agents,
  });
  const [question] = waiting;
  if (question === undefined) {
    const unsent = state.pendingOpenQuestionDeliveries[session.id];
    return unsent === undefined
      ? null
      : {
          title: unsent.pairs.length === 1 ? 'Your answer' : 'Your answers',
          text: unsent.error,
          at: null,
          agentId: null,
          moreCount: 0,
        };
  }
  const asker = agents.find((agent) => agent.id === question.createdByAgentId);
  return {
    title: asker === undefined ? 'Question' : agentNounOf({ state, agent: asker }),
    text: questionParts({ text: question.text }).title,
    at: question.createdAt,
    agentId: asker?.id ?? null,
    moreCount: waiting.length - 1,
  };
};

const attentionSubjectOf = ({ state, session, info }: Params): StateWordSubject | null => {
  const reason = info.attention;
  if (reason === null) {
    return null;
  }
  const agents = attentionAgentsOf({ state, sessionId: session.id, reason });
  const [agent] = agents;
  if (reason === 'unread-reply') {
    return agentSubjectOf({
      state,
      agents,
      text: agent?.outputSummary,
      at: agent?.lastFinishedAt,
    });
  }
  if (reason === 'open-question') {
    return questionSubjectOf({ state, session, info });
  }
  if (reason === 'needs-approval' && agent !== undefined) {
    return agentSubjectOf({
      state,
      agents,
      text: askedCallOf({ state, agent }),
      at: blockedAtOf({ state, agent }),
    });
  }
  if (reason === 'agent-error' && agent !== undefined) {
    return agentSubjectOf({
      state,
      agents,
      text: errorTextOf({ state, agent }),
      at: errorAtOf({ state, agent }),
    });
  }
  if (reason === 'slack-reply-waiting') {
    const draft = state.sessionSlackDrafts[session.id]?.find((candidate) =>
      isSlackDraftWaiting({ draft: candidate }),
    );
    return agentSubjectOf({ state, agents, text: draft?.body, at: draft?.createdAt });
  }
  if (reason === 'browser-ask') {
    const lends = waitingLendsOf({ lends: state.browserLends[session.id] });
    const [lend] = lends;
    return lend === undefined
      ? null
      : {
          title: 'Scout',
          text: lendWaitingTextOf({ lend }),
          at: null,
          agentId: null,
          moreCount: lends.length - 1,
        };
  }
  return agentSubjectOf({ state, agents });
};

const runningSubjectOf = ({ state, session }: Params): StateWordSubject | null =>
  agentSubjectOf({
    state,
    agents: runningAgentsOf({ state, sessionId: session.id }),
  });

const REQUEST_REASONS: ReadonlySet<SessionStageInfo['attention']> = new Set([
  'ci-failed',
  'changes-requested',
  'pr-approved',
  'pr-queued',
]);

export const stateWordSubjectOf = ({ state, session, info }: Params): StateWordSubject | null => {
  if (info.attention !== null && !REQUEST_REASONS.has(info.attention)) {
    return attentionSubjectOf({ state, session, info });
  }
  if (info.stage === 'running') {
    return runningSubjectOf({ state, session, info });
  }
  if (info.prState === null) {
    return null;
  }
  return {
    title: sentenceCase({ text: info.reason }),
    text: cachedBranchFactsOf({ state, session }).staged?.title ?? null,
    at: null,
    agentId: null,
    moreCount: 0,
  };
};
