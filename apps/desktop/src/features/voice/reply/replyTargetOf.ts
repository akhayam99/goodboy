import type { VoiceHeard } from '../../../store/slices/voice/state';
import type { AppStore } from '../../../store/store';
import { isTurnHere } from '../isTurnHere';
import { openChoiceOf } from '../openChoiceOf';
import { planHereOf } from '../planHereOf';
import { recentLanguagesOf } from '../thread/recentLanguagesOf';
import { replyLanguageOf } from '../thread/replyLanguageOf';

const APP_LANGUAGE = 'en';

export type ReplyTarget = {
  readonly heardId: string;
  readonly key: string;
  readonly markdown: string;
  readonly language: string | null;
};

type Params = {
  readonly state: AppStore;
};

type HeardParams = Params & {
  readonly heard: VoiceHeard;
};

type Line = Pick<ReplyTarget, 'key' | 'markdown'>;

const planLineOf = ({ state }: Params): Line | null => {
  const plan = planHereOf({ state });
  const step = plan?.steps.find((candidate) => candidate.status === 'needs');
  if (plan === null || plan.source !== 'voice' || step === undefined || step.pending === null) {
    return null;
  }
  return {
    key: `plan:${plan.id}:${step.index}:${step.pending.kind}`,
    markdown: step.pending.kind === 'confirm' ? step.pending.text : step.pending.question,
  };
};

const turnLineOf = ({ state, heard }: HeardParams): Line | null => {
  const turn = state.voiceTurns[heard.id];
  if (turn === undefined || turn.status === 'running' || !isTurnHere({ state, turnId: heard.id })) {
    return null;
  }
  const open = openChoiceOf({ items: turn.items });
  if (open !== null) {
    return { key: `choice:${turn.id}:${open.at}`, markdown: open.choice.question };
  }
  const answer = [...turn.items].reverse().find((item) => item.kind === 'answer');
  return answer?.kind === 'answer' ? { key: `answer:${turn.id}`, markdown: answer.markdown } : null;
};

const modelLineOf = ({ state, heard }: HeardParams): Line | null => {
  if (heard.verdict === 'notUnderstood') {
    return heard.question === undefined
      ? null
      : { key: `asked:${heard.id}`, markdown: heard.question };
  }
  return heard.verdict === 'planned' ? turnLineOf({ state, heard }) : null;
};

export const replyTargetOf = ({ state }: Params): ReplyTarget | null => {
  const heard = state.voiceHeard;
  if (
    heard === null ||
    heard.source !== 'voice' ||
    heard.verdict === 'working' ||
    heard.verdict === 'listening' ||
    state.voiceDictation !== null ||
    state.voiceSpoken.length > 0
  ) {
    return null;
  }
  const asked = planLineOf({ state });
  if (asked !== null) {
    return { ...asked, heardId: heard.id, language: APP_LANGUAGE };
  }
  const line = modelLineOf({ state, heard });
  if (line === null) {
    return null;
  }
  return {
    ...line,
    heardId: heard.id,
    language: replyLanguageOf({
      said: heard.said,
      language: heard.language,
      recent: recentLanguagesOf({ state, exceptId: heard.id }),
    }),
  };
};
