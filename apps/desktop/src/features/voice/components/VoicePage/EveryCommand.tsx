import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { AnyVoiceCommand } from '../../../commands/voiceCommand';
import { NAMES } from '../../../../shared/utils/names';
import { commandCountOf } from '../../commandCountOf';
import { commandLabelOf } from '../../commandLabelOf';

type Props = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

export const EveryCommand = ({ commands }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const count = commandCountOf({ commands });
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <Button
        variant="quiet"
        size="sm"
        className="self-start"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        {`${NAMES.seeEveryCommand} (${count})`}
      </Button>
      {isOpen ? (
        <ul data-voice-commands="" className="flex min-w-0 flex-col">
          {commands.map((command) => (
            <li key={command.id} className="flex min-w-0 items-center gap-tight py-1">
              <span className="min-w-0 flex-1 truncate text-ui text-foreground">
                {commandLabelOf({ command })}
              </span>
              <span className="shrink-0 text-meta text-faint-foreground">{command.area}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};
