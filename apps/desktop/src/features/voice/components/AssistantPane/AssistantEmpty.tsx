import { SelectableRow } from '@goodboy/ui';
import { EMPTY_EXAMPLES } from '../../emptyExamples';
import { isOffered } from '../../../../shared/platform/isOffered';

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
      {isOffered({ thing: 'talking' }) ? 'Say or type' : 'Type'} what you want done. You are asked
      before anything is sent, merged or deleted.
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
  </section>
);
