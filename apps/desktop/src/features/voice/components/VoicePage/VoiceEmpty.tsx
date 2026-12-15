import { SelectableRow } from '@goodboy/ui';
import type { AnyVoiceCommand } from '../../../commands/voiceCommand';
import { VOICE_EXAMPLES } from '../../voiceExamples';
import { voiceAreaNameOf } from '../../voiceAreaNameOf';
import { EveryCommand } from './EveryCommand';

type Props = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly onExample: (phrase: string) => void;
};

export const VoiceEmpty = ({ commands, onExample }: Props) => (
  <section className="flex min-w-0 flex-col gap-default">
    <p className="text-prose text-muted-foreground">
      Say what you want done, in Italian or English, and Goodboy turns it into steps you can check,
      confirm and undo.
    </p>
    <dl className="flex min-w-0 flex-col gap-tight">
      {VOICE_EXAMPLES.map((group) => (
        <div key={group.area} className="flex min-w-0 items-start gap-default">
          <dt className="w-36 shrink-0 pt-2 text-meta text-faint-foreground">
            {voiceAreaNameOf({ area: group.area })}
          </dt>
          <dd className="flex min-w-0 flex-1 flex-col">
            {group.examples.map((example) => (
              <SelectableRow
                key={example.phrase}
                selected={false}
                onClick={() => onExample(example.phrase)}
                className="h-8 w-auto min-w-0 items-center gap-tight self-start px-2"
              >
                <span className="min-w-0 truncate text-ui text-foreground">“{example.phrase}”</span>
                <span className="text-meta text-faint-foreground">
                  {example.language.toUpperCase()}
                </span>
              </SelectableRow>
            ))}
          </dd>
        </div>
      ))}
    </dl>
    <EveryCommand commands={commands} />
  </section>
);
