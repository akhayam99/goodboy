import type { AppStore } from '../../../store/store';
import { countNoun } from '../../../shared/utils/countNoun';
import { formatClock } from '../../../shared/utils/time/formatClock';
import type { Answer } from '../answer';
import { answerOf } from './answerOf';
import { openSessionsOf } from './openSessionsOf';
import { sessionStatusAnswerOf } from './sessionStatusAnswerOf';
import type { ThingRef } from './thingRef';

type Params = {
  readonly state: AppStore;
  readonly ref: ThingRef;
  readonly now: number;
};

const GONE = 'That is no longer here';

const workflowAnswerOf = ({ state, ref, now }: Params): Answer => {
  const workspaceId = state.currentWorkspaceId;
  const workflows = workspaceId === null ? [] : (state.phaseTemplates[workspaceId] ?? []);
  const workflow = workflows.find((candidate) => candidate.id === ref.id);
  if (workflow === undefined) {
    return answerOf({ headline: GONE, now });
  }
  const using = openSessionsOf({ state }).filter((session) =>
    session.workflowRuns.some((run) => run.workflowId === workflow.id),
  );
  return answerOf({
    headline:
      using.length === 0
        ? `No open session runs ${workflow.name}`
        : `${countNoun({ count: using.length, one: 'open session' })} ${using.length === 1 ? 'runs' : 'run'} ${workflow.name}`,
    now,
    target: { kind: 'place', place: 'workflows' },
    items: using.map((session) => ({
      key: session.id,
      label: session.goal,
      detail: null,
      target: { kind: 'session', sessionId: session.id },
    })),
  });
};

const meetingAnswerOf = ({ state, ref, now }: Params): Answer => {
  const meeting = (state.meetingsList ?? []).find((item) => item.meeting.id === ref.id)?.meeting;
  if (meeting === undefined) {
    return answerOf({ headline: GONE, now });
  }
  const clock = formatClock({ at: meeting.startAt });
  return answerOf({
    headline:
      meeting.startAt > now
        ? `${meeting.titleSnapshot} starts at ${clock}`
        : `${meeting.titleSnapshot} started at ${clock}`,
    now,
    target: { kind: 'place', place: 'calendar' },
  });
};

export const thingStatusAnswerOf = ({ state, ref, now }: Params): Answer => {
  if (ref.kind === 'workflow') {
    return workflowAnswerOf({ state, ref, now });
  }
  if (ref.kind === 'meeting') {
    return meetingAnswerOf({ state, ref, now });
  }
  const session = state.sessions.find((candidate) => candidate.id === ref.id);
  return session === undefined
    ? answerOf({ headline: GONE, now })
    : sessionStatusAnswerOf({ state, session, now });
};
