import type { VoiceTurnItem } from '@goodboy/types';
import { Kbd } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import { AnswerOptionRow } from '../../../../shared/components/AnswerOptionRow';

type ChoiceItem = Extract<VoiceTurnItem, { readonly kind: 'choice' }>;

type Props = {
  readonly choice: ChoiceItem;
};

export const ChoiceItem = ({ choice }: Props) => (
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
