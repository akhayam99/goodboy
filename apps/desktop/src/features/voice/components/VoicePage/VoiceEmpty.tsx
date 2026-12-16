import { useMemo } from 'react';
import { Button, SelectableRow } from '@goodboy/ui';
import type { AnyVoiceCommand } from '../../../commands/voiceCommand';
import { openSettings } from '../../../settings/openSettings';
import { useAppStore } from '../../../../store';
import { latestProjectNameOf } from '../../latestProjectNameOf';
import { latestSessionOf } from '../../latestSessionOf';
import { voiceAreaNameOf } from '../../voiceAreaNameOf';
import { voiceExamplesOf } from '../../voiceExamplesOf';
import { EveryCommand } from './EveryCommand';

type Props = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly onExample: (phrase: string) => void;
};

export const VoiceEmpty = ({ commands, onExample }: Props) => {
  const goal = useAppStore((state) => latestSessionOf({ state })?.goal ?? null);
  const project = useAppStore((state) => latestProjectNameOf({ state }));
  const examples = useMemo(() => voiceExamplesOf({ goal, project }), [goal, project]);

  return (
    <section className="flex min-w-0 flex-col gap-default">
      <p className="text-prose text-muted-foreground">
        Say what you want done, in Italian or English, and Goodboy turns it into steps you can
        check, confirm and undo.
      </p>
      <dl className="flex min-w-0 flex-col gap-tight">
        {examples.map((group) => (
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
                  <span className="min-w-0 truncate text-ui text-foreground">
                    “{example.phrase}”
                  </span>
                  <span className="text-meta text-faint-foreground">
                    {example.language.toUpperCase()}
                  </span>
                </SelectableRow>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex min-w-0 flex-wrap items-center gap-tight text-meta text-muted-foreground">
        <span>When the talk key does nothing, another app may hold it.</span>
        <Button
          variant="quiet"
          size="sm"
          onClick={() => openSettings({ scope: 'app', section: 'shortcuts', door: true })}
        >
          Change the talk key
        </Button>
      </div>
      <EveryCommand commands={commands} />
    </section>
  );
};
