import { useAppStore } from '../../../../store';
import type { CardView } from '../../cardViewOf';
import { useVoicePorts } from '../../hooks/useVoicePorts';
import { ChoiceAsk } from '../ChoiceAsk';
import { CardRows } from './CardRows';

type Props = {
  readonly view: Extract<CardView, { readonly kind: 'question' }>;
};

type PickParams = {
  readonly index: number;
};

export const QuestionBody = ({ view }: Props) => {
  const ports = useVoicePorts();
  const pick = ({ index }: PickParams): void => {
    const state = useAppStore.getState();
    if (view.source === 'plan') {
      void state.pickCandidate({
        planId: view.id,
        stepIndex: view.stepIndex,
        candidateIndex: index,
      });
      return;
    }
    void state.pickTurnChoice({ turnId: view.id, optionIndex: index, ports });
  };
  const asking = (
    <ChoiceAsk
      turnId={view.id}
      question={view.sentence}
      options={view.options.map((label, index) => ({
        label,
        detail: view.details?.[index] ?? null,
      }))}
      isFloating
      ports={ports}
      onPick={pick}
      onRefuse={() => void useAppStore.getState().refuseChoice()}
    />
  );
  return view.steps === undefined ? asking : <CardRows steps={view.steps} asking={asking} />;
};
