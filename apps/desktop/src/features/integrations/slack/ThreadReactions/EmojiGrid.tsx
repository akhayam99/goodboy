import { Button, EmptyLine, SearchField } from '@goodboy/ui';
import { useMemo, useState } from 'react';
import type { SlackEmojiTable } from '../../../../shared/slackEmoji/slackEmojiOf';
import { FREQUENT_EMOJI } from './FREQUENT_EMOJI';

type PickParams = {
  readonly name: string;
};

type Props = {
  readonly emoji: SlackEmojiTable;
  readonly onPick: (params: PickParams) => void;
};

const SHOWN = 48;

export const EmojiGrid = ({ emoji, onPick }: Props) => {
  const [search, setSearch] = useState('');
  const sought = search.trim().toLowerCase().replaceAll(' ', '_').replaceAll(':', '');
  const names = useMemo(() => {
    if (sought === '') {
      return FREQUENT_EMOJI.filter((name) => emoji.has(name));
    }
    const found = [...emoji.keys()].filter((name) => name.includes(sought));
    return [
      ...found.filter((name) => name.startsWith(sought)),
      ...found.filter((name) => !name.startsWith(sought)),
    ].slice(0, SHOWN);
  }, [emoji, sought]);
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <SearchField
        ariaLabel="Search emoji"
        placeholder="Search emoji"
        value={search}
        onChange={setSearch}
        onKeyDown={(event) => {
          const [first] = names;
          if (event.key !== 'Enter' || first === undefined) {
            return;
          }
          event.preventDefault();
          onPick({ name: first });
        }}
        autoFocus
      />
      {names.length === 0 ? (
        <div role="status" className="px-2">
          <EmptyLine>No emoji with this name</EmptyLine>
        </div>
      ) : (
        <div className="grid grid-cols-8 gap-0.5">
          {names.map((name) => (
            <Button
              key={name}
              variant="ghost"
              size="sm"
              aria-label={`:${name}:`}
              title={`:${name}:`}
              onClick={() => onPick({ name })}
            >
              <span aria-hidden>{emoji.get(name)}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
};
