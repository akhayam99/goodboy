import type { AnyVoiceCommand } from '../../../commands/voiceCommand';
import { VOICE_EXAMPLES } from '../../voiceExamples';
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
    <dl className="flex min-w-0 flex-col">
      {VOICE_EXAMPLES.map((group) => (
        <div key={group.area} className="flex min-w-0 items-start gap-default py-1">
          <dt className="w-36 shrink-0 pt-2 text-meta text-faint-foreground">{group.area}</dt>
          <dd className="flex min-w-0 flex-1 flex-col">
            {group.examples.map((example) => (
              <button
                key={example.phrase}
                type="button"
                aria-label={`Use the phrase ${example.phrase}`}
                onClick={() => onExample(example.phrase)}
                className="flex h-8 min-w-0 items-center gap-tight self-start rounded-md px-2 text-left hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <span className="min-w-0 truncate text-ui text-foreground">“{example.phrase}”</span>
                <span className="text-meta text-faint-foreground">
                  {example.language.toUpperCase()}
                </span>
              </button>
            ))}
          </dd>
        </div>
      ))}
    </dl>
    <EveryCommand commands={commands} />
  </section>
);
