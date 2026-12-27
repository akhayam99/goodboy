import type { Tone } from '@goodboy/ui';
import type { SessionAttentionReason, SessionStageInfo } from '@goodboy/types';
import { sentenceCase } from '../../../../shared/utils/sentenceCase';
import { ATTENTION_REASON_META, attentionWordsOf } from '../../../session/session-stage';

export type CardNow = Readonly<{
  words: string;
  tone: Tone | null;
  reason: SessionAttentionReason | null;
  isLive: boolean;
}>;

type Params = {
  readonly info: SessionStageInfo;
  readonly phrase: string | null;
  readonly isArchived: boolean;
  readonly role?: string | null;
};

type InfoParams = {
  readonly info: SessionStageInfo;
};

const URGENT_REASONS = ['open-question', 'ci-failed'] as const;

const waitingReasonOf = ({ info }: InfoParams): SessionAttentionReason | null => {
  if (info.attention !== null) {
    return info.attention;
  }
  const others = info.otherReasons ?? [];
  const hasQuestion = (info.openQuestionCount ?? 0) > 0;
  return (
    URGENT_REASONS.find(
      (reason) => others.includes(reason) || (reason === 'open-question' && hasQuestion),
    ) ?? null
  );
};

const runningCountOf = ({ info }: InfoParams): number =>
  Math.max(info.runningCount ?? 0, info.isRunning === true ? 1 : 0);

export const cardNowOf = ({ info, phrase, isArchived, role = null }: Params): CardNow | null => {
  if (isArchived) {
    return null;
  }
  const reason = waitingReasonOf({ info });
  if (reason !== null) {
    return {
      words: attentionWordsOf({ reason, counts: info }),
      tone: ATTENTION_REASON_META[reason].tone,
      reason,
      isLive: false,
    };
  }
  const running = runningCountOf({ info });
  if (running > 0 || phrase !== null) {
    const counted = running > 1 ? `${running} agents running` : `${role ?? '1 agent'} running`;
    return { words: phrase ?? counted, tone: 'info', reason: null, isLive: true };
  }
  const fact = info.shortReason ?? info.reason;
  return info.addsFact && fact.trim() !== ''
    ? { words: sentenceCase({ text: fact.trim() }), tone: null, reason: null, isLive: false }
    : null;
};
