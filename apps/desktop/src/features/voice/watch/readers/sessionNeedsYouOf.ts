import { askedQuestionsBySession } from '../../../../store/slices/open-questions/held/askedQuestionsOf';
import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import { stageInfosOf } from '../../../../store/slices/session-view/stageInfosOf';
import { needsYouOf } from '../../../board/needsYou/needsYouOf';
import { openSessionsOf } from '../../../commands/answers/openSessionsOf';
import { GONE, type WatchRead } from '../watchRead';

type Params = {
  readonly state: AppStore;
  readonly ref: VoiceFocusRef;
};

export const sessionNeedsYouOf = ({ state, ref }: Params): WatchRead => {
  const open = openSessionsOf({ state });
  if (!open.some((session) => session.id === ref.id)) {
    return GONE;
  }
  const infos = stageInfosOf({ state, sessions: open });
  const needs = needsYouOf({
    sessions: open,
    infos,
    openQuestions: askedQuestionsBySession({ state }),
  });
  return {
    isGone: false,
    isMet: needs.moves.some((move) => move.sessionId === ref.id),
    headSha: null,
  };
};
