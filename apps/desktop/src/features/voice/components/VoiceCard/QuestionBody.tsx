import { Kbd, SelectableRow } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { CardView } from '../../cardViewOf';
import { useVoicePorts } from '../../hooks/useVoicePorts';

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
  return (
    <div className="flex min-w-0 flex-col gap-default">
      <p className="line-clamp-3 text-prose text-foreground">{view.sentence}</p>
      <div role="group" aria-label={view.sentence} className="flex min-w-0 flex-col">
        {view.options.map((option, index) => (
          <SelectableRow
            key={`${option}-${index}`}
            selected={false}
            onClick={() => pick({ index })}
            className="h-8 min-w-0 items-center gap-tight px-2"
          >
            <Kbd look="cap">{index + 1}</Kbd>
            <span className="min-w-0 flex-1 truncate text-ui text-foreground">{option}</span>
          </SelectableRow>
        ))}
      </div>
    </div>
  );
};
