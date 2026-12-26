import { Kbd } from '@goodboy/ui';

const KEY_HINTS = [
  ['↑↓', 'move'],
  ['Enter', 'link'],
  ['Esc', 'close'],
] as const;

export const LinkWorkKeys = () => (
  <div className="flex items-center gap-default bg-muted px-3 py-2 text-meta text-faint-foreground">
    {KEY_HINTS.map(([key, word]) => (
      <span key={word} className="flex items-center gap-tight">
        <Kbd look="cap">{key}</Kbd>
        {word}
      </span>
    ))}
  </div>
);
