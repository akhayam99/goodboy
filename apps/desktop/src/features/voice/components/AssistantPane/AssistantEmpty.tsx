import { SelectableRow } from '@goodboy/ui';
import { shortcutKeysOf } from '../../../../shared/keyboard/shortcutKeysOf';
import { EMPTY_EXAMPLES } from '../../emptyExamples';

type Props = {
  readonly onExample: (phrase: string) => void;
};

export const AssistantEmpty = ({ onExample }: Props) => (
  <section
    data-testid="assistant-empty"
    aria-label="What it can do"
    className="flex min-w-0 flex-col gap-default"
  >
    <p className="text-prose text-foreground">
      Say or type what you want done. You are asked before anything is sent, merged or deleted.
    </p>
    <div className="flex min-w-0 flex-col">
      {EMPTY_EXAMPLES.map((phrase) => (
        <SelectableRow
          key={phrase}
          selected={false}
          onClick={() => onExample(phrase)}
          className="h-8 min-w-0 items-center px-2"
        >
          <span className="min-w-0 truncate text-ui text-foreground">{phrase}</span>
        </SelectableRow>
      ))}
    </div>
    <p className="text-meta text-faint-foreground">
      Click the microphone or tap {shortcutKeysOf({ id: 'voice.talk' }).join(' ')} to talk. With the
      cursor in a text field, holding the same keys dictates there.
    </p>
  </section>
);
