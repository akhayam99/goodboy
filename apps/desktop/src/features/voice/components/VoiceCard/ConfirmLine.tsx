import { useAppStore } from '../../../../store';
import type { CardView } from '../../cardViewOf';
import { confirmHintOf } from '../../confirmHintOf';
import { useConfirmWait } from '../../hooks/useConfirmWait';
import { OUTSIDE_TEXT_REASON } from '../../outsideTextReason';

type Props = {
  readonly view: Extract<CardView, { readonly kind: 'confirm' }>;
};

export const ConfirmLine = ({ view }: Props) => {
  const wait = useConfirmWait({ planId: view.id, stepIndex: view.stepIndex });
  const isListening = useAppStore((state) => state.voiceListening !== null);
  const refusedWord = wait?.refusedWord ?? null;
  const reason = view.reason === 'outsideText' ? OUTSIDE_TEXT_REASON : null;
  const line =
    refusedWord === null
      ? reason
      : confirmHintOf({
          verb: view.verb,
          isSpoken: true,
          isStrict: true,
          isListening,
          refusedWord,
          isCutOff: wait?.isCutOff ?? false,
        });
  return line === null ? null : (
    <p data-voice-confirm-line="" role="status" className="text-meta text-muted-foreground">
      {line}
    </p>
  );
};
