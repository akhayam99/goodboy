import type { ContextSlot, Session } from '@goodboy/types';
import { outsideGoalOfSlots } from '../../store/runtime/outsideText/outsideGoalOfSlots';
import { framedTextOf } from '../../store/runtime/outsideText/framedTextOf';
import type { OutsideGoal } from '../../store/runtime/outsideText/types';
import { redactSecrets } from '../../shared/utils/redactSecrets';
import { formatBriefCount } from './artifactBrief';

export const SESSION_GOAL_LIMITS = {
  chars: 2_000,
} as const;

export const SESSION_GOAL_CLIP_NOTE = `session goal cut at ${formatBriefCount({
  value: SESSION_GOAL_LIMITS.chars,
})} characters`;

export type SessionGoalText = Readonly<{
  editorText: string;
  packText: string;
  isClipped: boolean;
  isDetailed: boolean;
}>;

type Params = Readonly<{
  slots: ReadonlyArray<ContextSlot>;
  session: Pick<Session, 'goal'>;
}>;

type PackParams = Readonly<{
  text: string;
  outside: OutsideGoal | null;
}>;

const packValue = ({
  text,
  outside,
}: PackParams): Pick<SessionGoalText, 'packText' | 'isClipped'> => {
  const texts = (outside?.texts ?? []).map((entry) => ({
    ...entry,
    text: redactSecrets({ text: entry.text }),
  }));
  const redacted = redactSecrets({ text });
  if (redacted.length <= SESSION_GOAL_LIMITS.chars) {
    return { packText: framedTextOf({ text: redacted, texts }).text, isClipped: false };
  }
  const clipped = redacted.slice(0, SESSION_GOAL_LIMITS.chars);
  return { packText: framedTextOf({ text: clipped, texts }).text, isClipped: true };
};

export const sessionGoalText = ({ slots, session }: Params): SessionGoalText => {
  const outside = outsideGoalOfSlots({ slots });
  const title: SessionGoalText = {
    editorText: session.goal,
    ...packValue({ text: session.goal, outside }),
    isDetailed: false,
  };
  const slot = slots.find((entry) => entry.key === 'goal');
  if (slot === undefined || slot.enabled === false) {
    return title;
  }
  const detailed = slot.value.trim();
  if (detailed.length === 0 || detailed === session.goal.trim()) {
    return title;
  }
  return {
    editorText: detailed,
    ...packValue({ text: detailed, outside }),
    isDetailed: true,
  };
};
