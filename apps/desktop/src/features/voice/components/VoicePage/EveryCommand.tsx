import { useState } from 'react';
import { Button, SearchField } from '@goodboy/ui';
import type { AnyVoiceCommand } from '../../../commands/voiceCommand';
import { NAMES } from '../../../../shared/utils/names';
import { commandCountOf } from '../../commandCountOf';
import { commandRowsOf } from '../../commandRowsOf';

type Props = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

export const EveryCommand = ({ commands }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const count = commandCountOf({ commands });
  const rows = commandRowsOf({ commands, query });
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
        <div className="flex min-w-0 flex-col gap-tight">
          <SearchField
            value={query}
            onChange={setQuery}
            ariaLabel={NAMES.searchVoiceCommands}
            placeholder="Search by name or area"
            autoComplete="off"
            spellCheck={false}
          />
          <ul data-voice-commands="" className="flex min-w-0 flex-col">
            {rows.map((row) => (
              <li key={row.id} className="flex h-8 min-w-0 items-center gap-tight">
                <span className="min-w-0 flex-1 truncate text-ui text-foreground">{row.label}</span>
                <span className="shrink-0 text-meta text-faint-foreground">{row.area}</span>
              </li>
            ))}
          </ul>
          {rows.length === 0 ? (
            <p className="text-meta text-muted-foreground">{`Nothing matches “${query.trim()}”.`}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
