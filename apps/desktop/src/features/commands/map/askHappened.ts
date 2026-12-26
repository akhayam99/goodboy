import { dayStartOf } from '../../calendar/dayStartOf';
import { homeDays } from '../../home/homeDays';
import { openedDayOf } from '../../home/model/openedDayOf';
import { sinceOf } from '../../home/model/sinceOf';
import { TRANSCRIPT_LIMIT } from '../../home/model/transcriptLimit';
import { readHappened } from '../../home/reads/readHappened';
import { needsYouOf } from '../../board/needsYou/needsYouOf';
import { askedQuestionsBySession } from '../../../store/slices/open-questions/held/askedQuestionsOf';
import { stageInfosOf } from '../../../store/slices/session-view/stageInfosOf';
import { happenedAnswerOf } from '../answers/happenedAnswerOf';
import { openSessionsOf } from '../answers/openSessionsOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

const NO_WORKSPACE = 'Open a workspace first.';

export const ASK_HAPPENED: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'ask.happened',
    area: 'questions',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['cosa è successo da ieri', "cos'è successo da ieri", 'cosa è successo'],
      en: ['what happened since yesterday', 'what happened while I was away', 'what happened'],
      es: ['qué ha pasado desde ayer'],
      fr: ["que s'est-il passé depuis hier"],
      de: ['was ist seit gestern passiert'],
    },
    pre: ({ state }) => (state.currentWorkspaceId === null ? { reason: NO_WORKSPACE } : null),
    describe: () => 'What happened',
    run: async ({ env }) => {
      const state = env.getState();
      const workspaceId = state.currentWorkspaceId;
      if (workspaceId === null) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      const now = Date.now();
      const today = dayStartOf({ at: now });
      const since = sinceOf({
        now,
        lastDayMs: homeDays.visit({
          workspaceId,
          now: today,
          openedDayMs: openedDayOf({ sessions: state.sessions, now: today }),
        }),
      });
      const sessions = openSessionsOf({ state });
      const { moves } = needsYouOf({
        sessions,
        infos: stageInfosOf({ state, sessions }),
        openQuestions: askedQuestionsBySession({ state }),
      });
      try {
        const rows = await readHappened({
          workspaceId,
          sinceMs: since.atMs,
          waitingIds: new Set(moves.map((move) => move.sessionId)),
          limit: TRANSCRIPT_LIMIT,
        });
        const answer = happenedAnswerOf({ state: env.getState(), rows, since, now });
        return { isOk: true, touched: [], answer };
      } catch {
        return { isOk: false, reason: "Couldn't read what happened." };
      }
    },
  },
});
