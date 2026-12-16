import { useRef } from 'react';
import { Keyboard, Microphone } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { Answer } from '../../../commands/answer';
import type { Plan } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { useAutoClose } from '../../hooks/useAutoClose';
import { useCardEscape } from '../../hooks/useCardEscape';
import { AnswerCard } from '../AnswerCard';
import { TalkingAbout } from '../TalkingAbout';
import { VoiceTag } from '../VoiceTag';

const ANSWER_DISMISS_MS = 30_000;

type Props = {
  readonly floatId: string;
  readonly plan: Plan;
  readonly answer: Answer;
  readonly stepIndex: number;
  readonly ports: VoicePorts;
};

export const FloatAnswer = ({ floatId, plan, answer, stepIndex, ports }: Props) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const isHoveredRef = useRef(false);
  const sink = () => useAppStore.getState().voiceSinkFloat({ floatId });
  useCardEscape({ onEscape: sink, isActive: true, isBase: true });
  useAutoClose({
    delayMs: ANSWER_DISMISS_MS,
    isHeld: () =>
      isHoveredRef.current || cardRef.current?.contains(document.activeElement) === true,
    onClose: sink,
    resetKey: `${floatId}:${answer.headline}:${answer.asOf}`,
  });
  const Glyph = plan.source === 'typed' ? Keyboard : Microphone;
  return (
    <div
      ref={cardRef}
      data-voice-card="answer"
      onPointerEnter={() => {
        isHoveredRef.current = true;
      }}
      onPointerLeave={() => {
        isHoveredRef.current = false;
      }}
      className="flex min-w-0 flex-col gap-tight p-default"
    >
      <div className="flex min-w-0 items-center gap-tight">
        <Glyph size={ICON_SIZE.row} aria-hidden className="shrink-0 text-faint-foreground" />
        <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">
          “{plan.utterance}”
        </span>
        <VoiceTag source={plan.source} language={plan.language} />
      </div>
      <TalkingAbout />
      <AnswerCard
        answer={answer}
        planId={plan.id}
        stepIndex={stepIndex}
        ports={ports}
        isLive={false}
      />
    </div>
  );
};
