import { countNoun } from '../../../shared/utils/countNoun';
import { projectById } from '../../../store/slices/projects/projectIndex';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import type { AppStore } from '../../../store/store';
import { SESSION_STAGE_META } from '../../session/session-stage';
import { sessionProjectIdsOf } from '../../session/sessionProjectIdsOf';
import type { Answer } from '../answer';
import { answerOf } from './answerOf';
import { openSessionsOf } from './openSessionsOf';

type Params = {
  readonly state: AppStore;
  readonly projectId: string;
  readonly now: number;
};

export const projectStatusAnswerOf = ({ state, projectId, now }: Params): Answer => {
  const project = projectById(state.projects, projectId);
  if (project === undefined) {
    return answerOf({ headline: 'That is no longer here', now });
  }
  const sessions = openSessionsOf({ state })
    .filter((session) =>
      sessionProjectIdsOf({ state, sessionId: session.id }).some((id) => id === project.id),
    )
    .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
  const infos = stageInfosOf({ state, sessions });
  return answerOf({
    headline:
      sessions.length === 0
        ? `No open session works in ${project.name}`
        : `${countNoun({ count: sessions.length, one: 'open session' })} in ${project.name}`,
    now,
    target: { kind: 'place', place: 'board' },
    items: sessions.map((session) => {
      const stage = infos[session.id]?.stage;
      return {
        key: session.id,
        label: session.goal,
        detail: stage === undefined ? null : SESSION_STAGE_META[stage].label,
        target: { kind: 'session', sessionId: session.id },
      };
    }),
  });
};
