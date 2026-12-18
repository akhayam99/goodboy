import { useRef } from 'react';
import type { Answer } from '../../../commands/answer';
import { useAppStore } from '../../../../store';
import { useAutoClose } from '../../hooks/useAutoClose';
import { useCardEscape } from '../../hooks/useCardEscape';
import { peekLinesOf } from '../../peekLinesOf';

const ANSWER_DISMISS_MS = 30_000;

type Props = {
  readonly peekId: string;
  readonly answer: Answer;
};

export const PeekAnswer = ({ peekId, answer }: Props) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const isHoveredRef = useRef(false);
  const sink = () => useAppStore.getState().voiceSinkPeek({ peekId });
  useCardEscape({ onEscape: sink, isActive: true, isBase: true });
  useAutoClose({
    delayMs: ANSWER_DISMISS_MS,
    isHeld: () =>
      isHoveredRef.current || cardRef.current?.contains(document.activeElement) === true,
    onClose: sink,
    resetKey: `${peekId}:${answer.headline}:${answer.asOf}`,
  });
  const lines = peekLinesOf({ answer });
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
      className="flex min-w-0 flex-col px-3 pb-default pt-default"
    >
      {lines.map((line, index) => (
        <p
          key={`${index}:${line}`}
          className={
            index === 0
              ? 'truncate text-ui text-foreground'
              : 'truncate text-ui text-muted-foreground'
          }
        >
          {line}
        </p>
      ))}
    </div>
  );
};
