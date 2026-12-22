import type { VoiceTurnItem } from '@goodboy/types';
import { Kbd, SelectableRow } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import type { VoicePorts } from '../../../commands/voicePorts';
import { AnswerOptionRow } from '../../../../shared/components/AnswerOptionRow';
import { useAppStore } from '../../../../store';
import { isSpokenControlOn } from '../../isSpokenControlOn';
import { pickHintOf } from '../../pickHintOf';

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
      <div
        data-voice-card="message"
        data-assistant-choice=""
        className="flex min-w-0 flex-col gap-tight rounded-lg bg-subtle p-default"
      >
        <p className="text-prose text-foreground">{choice.question}</p>
        <div role="listbox" aria-label={choice.question} className="flex min-w-0 flex-col">
          {choice.options.map((option, index) => (
            <SelectableRow
              key={option}
              selected={false}
              role="option"
              ariaSelected={false}
              onClick={() =>
                void useAppStore.getState().pickTurnChoice({ turnId, optionIndex: index, ports })
              }
              className="h-10 min-w-0 items-center gap-tight px-2"
            >
              <Kbd look="cap">{index + 1}</Kbd>
              <span className="min-w-0 flex-1 truncate text-ui text-foreground">{option}</span>
            </SelectableRow>
          ))}
        </div>
        <p className="text-meta text-faint-foreground">
          {pickHintOf({
            count: choice.options.length,
            isSpoken: isSpokenControlOn({ commands: ports.commands }),
          })}
        </p>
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
