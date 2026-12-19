import { useMemo } from 'react';
import { SelectableRow } from '@goodboy/ui';
import type { AnyVoiceCommand } from '../../../commands/voiceCommand';
import { shortcutKeysOf } from '../../../../shared/keyboard/shortcutKeysOf';
import { areaExamplesOf } from '../../areaExamplesOf';
import { commandCountOf } from '../../commandCountOf';

type Props = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly onExample: (phrase: string) => void;
  readonly isWide?: boolean;
};

const AREA_LIMIT = 6;

export const AssistantEmpty = ({ commands, onExample, isWide = false }: Props) => {
  const areas = useMemo(() => areaExamplesOf({ commands, limit: AREA_LIMIT }), [commands]);
  return (
    <section
      data-testid="assistant-empty"
      aria-label="What it can do"
      className="flex min-w-0 flex-col gap-default"
    >
      <p className="text-prose text-foreground">
        Say or type what you want done. It looks, does it, and asks before it sends, merges or
        deletes. {commandCountOf({ commands })} commands.
      </p>
      <div className={`grid min-w-0 gap-tight ${isWide ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {areas.map((area) => (
          <div
            key={area.area}
            className="flex min-w-0 flex-col gap-1 rounded-lg bg-subtle px-default py-2"
          >
            <p className="flex min-w-0 items-center justify-between text-meta text-faint-foreground">
              <span>{area.name}</span>
              <span className="tabular-nums">{area.count}</span>
            </p>
            {area.phrases.map((phrase) => (
              <SelectableRow
                key={phrase}
                selected={false}
                onClick={() => onExample(phrase)}
                className="h-8 min-w-0 items-center px-2"
              >
                <span className="min-w-0 truncate text-ui text-foreground">“{phrase}”</span>
              </SelectableRow>
            ))}
          </div>
        ))}
      </div>
      <p className="text-meta text-faint-foreground">
        Hold {shortcutKeysOf({ id: 'voice.talk' }).join(' ')} anywhere in the app. With the cursor
        in a text field, the same keys dictate there.
      </p>
    </section>
  );
};
