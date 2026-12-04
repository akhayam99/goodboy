import { Chip, ICON_SIZE } from '@goodboy/ui';
import { Check, CircleAlert, X } from '@goodboy/ui/icons';
import type { AgentCardVerdict as Verdict } from './agentCardOf';

type Props = {
  readonly verdict: Verdict;
};

const VERDICT_ICON = {
  ok: Check,
  'not ok': X,
  blocked: CircleAlert,
} as const satisfies Record<Verdict['word'], typeof Check>;

export const AgentCardVerdict = ({ verdict }: Props) => {
  const Icon = VERDICT_ICON[verdict.word];
  return (
    <Chip
      tone={verdict.tone}
      label={verdict.word}
      icon={<Icon size={ICON_SIZE.control} aria-hidden />}
    />
  );
};
