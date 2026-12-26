import { askedQuestionsBySession } from '../../../../store/slices/open-questions/held/askedQuestionsOf';
import { needsYouOf } from '../../../board/needsYou/needsYouOf';
import { openSessionsOf } from '../../../commands/answers/openSessionsOf';
import { SESSION_STAGE_META } from '../../../session/session-stage';
import { stageInfosOf } from '../../../../store/slices/session-view/stageInfosOf';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { leadStateOf } from './leadStateOf';
import type { LookParams } from './lookParams';
import { projectNameOf } from './projectNameOf';
import { pullRequestRefOf } from './pullRequestRefOf';
import { sessionRefOf } from './sessionRefOf';

export type SessionsFilter = 'needsYou' | 'running' | 'review' | 'building' | 'done';

type Params = LookParams & {
  readonly stage?: SessionsFilter;
  readonly project?: string;
};

const MAX_ROWS = 12;

export const lookSessions = ({ state, handles, now, stage, project }: Params) => {
  const open = openSessionsOf({ state });
  const infos = stageInfosOf({ state, sessions: open });
  const needs = new Set<string>(
    needsYouOf({
      sessions: open,
      infos,
      openQuestions: askedQuestionsBySession({ state }),
    }).moves.map((move) => move.sessionId),
  );
  const wanted = (project ?? '').trim().toLowerCase();
  const matching = open
    .filter((session) => {
      if (stage === 'needsYou' && !needs.has(session.id)) {
        return false;
      }
      if (stage !== undefined && stage !== 'needsYou' && infos[session.id]?.stage !== stage) {
        return false;
      }
      return (
        wanted === '' || (projectNameOf({ state, session }) ?? '').toLowerCase().includes(wanted)
      );
    })
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return {
    total: matching.length,
    sessions: matching.slice(0, MAX_ROWS).map((session) => ({
      ...sessionRefOf({ session, handles }),
      stage: SESSION_STAGE_META[infos[session.id]?.stage ?? 'building'].label,
      project: projectNameOf({ state, session }),
      lead: leadStateOf({ views: state.autoTreeViews[session.id] ?? [] }),
      pullRequest: pullRequestRefOf({ state, handles, sessionId: session.id }),
      updated: formatAge({ from: session.updatedAt, now }),
    })),
  };
};
