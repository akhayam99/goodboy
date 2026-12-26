import type { VoiceTurnItem } from '@goodboy/types';
import { Kbd } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import type { VoicePorts } from '../../../commands/voicePorts';
import { AnswerOptionRow } from '../../../../shared/components/AnswerOptionRow';
import { useAppStore } from '../../../../store';
import { ChoiceAsk } from '../ChoiceAsk';

type ChoiceItem = Extract<VoiceTurnItem, { readonly kind: 'choice' }>;

type Props = {
  readonly choice: ChoiceItem;
  readonly turnId: string;
  readonly isOpen: boolean;
  readonly ports: VoicePorts;
};

export const ChoiceItem = ({ choice, turnId, isOpen, ports }: Props) => {
  if (isOpen) {
    return (
      <div data-voice-card="message" data-assistant-choice="" className="flex min-w-0 flex-col">
        <ChoiceAsk
          turnId={turnId}
          question={choice.question}
          options={choice.options.map((label) => ({ label, detail: null }))}
          ports={ports}
          onPick={({ index }) =>
            void useAppStore.getState().pickTurnChoice({ turnId, optionIndex: index, ports })
          }
          onRefuse={() => void useAppStore.getState().refuseChoice()}
        />
      </div>
    );
  }
  return (
    <div data-assistant-choice="" className="flex min-w-0 flex-col gap-1">
      <p className="text-prose text-foreground">{choice.question}</p>
      {choice.picked === null ? null : (
        <div className="flex min-w-0 flex-col">
          {choice.options.map((option, index) => (
            <AnswerOptionRow
              key={option}
              label={option}
              keyHint={
                index === choice.picked ? <Check aria-hidden /> : <Kbd look="cap">{index + 1}</Kbd>
              }
              selected={index === choice.picked}
              dimmed={index !== choice.picked}
              disabled
              onToggle={() => undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
};
