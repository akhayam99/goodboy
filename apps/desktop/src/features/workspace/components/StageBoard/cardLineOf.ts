import type { Tone } from '@goodboy/ui';
import type { SessionAttentionReason } from '@goodboy/types';
import { sentenceCase } from '../../../../shared/utils/sentenceCase';
import type { CardNow } from './cardNowOf';
import type { DynamicAction } from './StageBoardCard/useDynamicActions';

export type CardLine = Readonly<{
  words: string;
  tone: Tone | null;
  isLive: boolean;
  press: DynamicAction | null;
  side: DynamicAction | null;
  isAboutChecks: boolean;
}>;

type Params = {
  readonly now: CardNow | null;
  readonly attention: DynamicAction | null;
  readonly actions: ReadonlyArray<DynamicAction>;
};

type ForReasonParams = {
  readonly action: DynamicAction;
  readonly reason: SessionAttentionReason | null;
};

const isForReason = ({ action, reason }: ForReasonParams): boolean =>
  action.key === `attention:${reason}` ||
  (action.key === 'questions' && reason === 'open-question') ||
  (action.key === 'unread' && reason === 'unread-reply');

export const cardLineOf = ({ now, attention, actions }: Params): CardLine | null => {
  if (now === null) {
    const [action, side = null] = actions;
    return action === undefined
      ? null
      : {
          words: sentenceCase({ text: action.label }),
          tone: action.tone === 'primary' ? null : action.tone,
          isLive: false,
          press: action,
          side,
          isAboutChecks: false,
        };
  }
  const { words, tone, reason, isLive } = now;
  const candidates = attention === null ? actions : [...actions, attention];
  return {
    words,
    tone,
    isLive,
    press: candidates.find((action) => isForReason({ action, reason })) ?? null,
    isAboutChecks: reason === 'ci-failed',
    side: actions.find((action) => !isForReason({ action, reason })) ?? null,
  };
};
