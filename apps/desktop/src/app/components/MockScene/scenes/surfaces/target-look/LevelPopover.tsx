import { useState } from 'react';
import { Checkbox, FLOATING_SURFACE, ICON_SIZE, ROW_INTERACTIVE, cn } from '@goodboy/ui';
import { GitPullRequestArrow } from '@goodboy/ui/icons';
import { LevelThermometer } from './LevelThermometer';
import { LEVELS, type LevelId, type LevelSpec } from './levels';

type Props = {
  readonly selected: LevelSpec;
  readonly onPick: (level: LevelId) => void;
};

export const LevelPopover = ({ selected, onPick }: Props) => {
  const [hovered, setHovered] = useState<LevelSpec | null>(null);
  const [isDefaultForRuns, setIsDefaultForRuns] = useState(false);
  const shown = hovered ?? selected;
  const isPreview = shown.id !== selected.id;

  return (
    <section
      role="dialog"
      aria-label="Initiative level"
      className={cn(
        FLOATING_SURFACE,
        'flex w-80 flex-col gap-2 p-2 motion-safe:animate-popover-in',
      )}
    >
      <div className="flex items-center justify-between px-2 pt-1 text-meta text-faint-foreground">
        <span>Initiative</span>
        <kbd className="font-sans">⌘⇧P</kbd>
      </div>
      <ul className="flex flex-col" onMouseLeave={() => setHovered(null)}>
        {LEVELS.map((level) => (
          <li key={level.id}>
            <button
              type="button"
              aria-pressed={level.id === selected.id}
              onMouseEnter={() => setHovered(level)}
              onFocus={() => setHovered(level)}
              onClick={() => onPick(level.id)}
              className={cn(
                ROW_INTERACTIVE,
                'flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-ui',
                level.id === selected.id ? 'bg-muted' : '',
              )}
            >
              <span className="w-3 text-meta tabular-nums text-muted-foreground">{level.id}</span>
              <span className="flex-1 text-foreground">{level.name}</span>
              <LevelThermometer level={level.id} />
            </button>
          </li>
        ))}
      </ul>
      <p
        key={shown.id}
        aria-live="polite"
        className={cn(
          'min-h-10 rounded-md px-2 py-1 text-meta motion-safe:animate-text-swap',
          isPreview ? 'bg-muted text-foreground' : 'text-muted-foreground',
        )}
      >
        {shown.help}
      </p>
      <p className="flex items-center gap-2 px-2 text-meta text-muted-foreground">
        <GitPullRequestArrow size={ICON_SIZE.row} aria-hidden />
        This goal reaches a pull request. Merging is yours.
      </p>
      <div className="px-2 pb-1">
        <Checkbox
          checked={isDefaultForRuns}
          onChange={setIsDefaultForRuns}
          label={
            <span className="text-meta text-muted-foreground">Use for new runs in Harborline</span>
          }
        />
      </div>
    </section>
  );
};
