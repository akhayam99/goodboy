import type { AnswerTo } from '../../../../features/commands/ownWords/askedAbout';
import { isReplyOnly } from '../../../../features/commands/ownWords/isReplyOnly';
import { voiceWorkspaceOf } from '../../../../features/voice/voiceWorkspaceOf';
import type { GetFn, SetFn } from '../types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly said: string;
  readonly answerTo: AnswerTo | undefined;
};

export const noteQuestion = ({ set, get, said, answerTo }: Params): void => {
  const askedAt = Date.now();
  if (answerTo?.isPicked === true || isReplyOnly({ text: said })) {
    const about = answerTo?.about ?? null;
    set({ voiceAskedAbout: about === null ? null : { ...about, askedAt } });
    return;
  }
  const workspaceId = voiceWorkspaceOf({ state: get() });
  set({ voiceAskedAbout: { words: said, isMessage: false, workspaceId, askedAt } });
};
