import { ArrowDown, ArrowUp, ArrowUpDown, Check, TriangleAlert } from '@goodboy/ui/icons';
import type { IconGlyph } from '@goodboy/ui/icons';
import { ICON_SIZE, Tooltip, cn } from '@goodboy/ui';
import type { RepoRowFacts, RepoRowGlyph, RepoRowTone } from './repoRowFactsOf';

type Props = {
  readonly facts: RepoRowFacts;
  readonly isFocusable?: boolean;
};

const TONE_CLASS: Readonly<Record<RepoRowTone, string>> = {
  info: 'text-info',
  warning: 'text-warning',
  danger: 'text-danger',
  muted: 'text-muted-foreground',
  faint: 'text-faint-foreground',
};

const GLYPH: Readonly<Record<RepoRowGlyph, IconGlyph | null>> = {
  behind: ArrowDown,
  ahead: ArrowUp,
  diverged: ArrowUpDown,
  'up-to-date': Check,
  failed: TriangleAlert,
  none: null,
};

export const RepoStateMark = ({ facts, isFocusable = true }: Props) => {
  const Glyph = GLYPH[facts.glyph];
  return (
    <Tooltip content={facts.tooltip}>
      <span
        tabIndex={isFocusable ? 0 : undefined}
        className={cn('flex shrink-0 items-center gap-1 text-meta', TONE_CLASS[facts.tone])}
      >
        {Glyph === null ? null : <Glyph size={ICON_SIZE.mark} aria-hidden />}
        {facts.word}
      </span>
    </Tooltip>
  );
};
