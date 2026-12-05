import { ICON_SIZE } from '@goodboy/ui';
import { ChevronDown } from '@goodboy/ui/icons';
import { LevelThermometer } from './LevelThermometer';
import type { LevelSpec } from './levels';

type Props = {
  readonly level: LevelSpec;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

export const LevelChip = ({ level, isOpen, onToggle }: Props) => (
  <button
    type="button"
    aria-haspopup="dialog"
    aria-expanded={isOpen}
    aria-label={`Initiative level ${level.id}, ${level.name}`}
    onClick={onToggle}
    className="flex h-6 items-center gap-2 rounded-md px-2 text-meta text-muted-foreground ring-1 ring-border-soft hover:bg-hover hover:text-foreground"
  >
    <LevelThermometer level={level.id} />
    <span className="text-foreground tabular-nums">{level.id}</span>
    <span>{level.name}</span>
    <ChevronDown size={ICON_SIZE.row} aria-hidden />
  </button>
);
