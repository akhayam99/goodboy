import { useState, type ReactNode } from 'react';
import {
  AUTO_LEVELS,
  pullRequestLineOf,
  type AutoLevel,
  type PullRequestFrom,
} from '@goodboy/core/auto';
import { ICON_SIZE, SelectableRow, cn } from '@goodboy/ui';
import { GitPullRequestArrow } from '@goodboy/ui/icons';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import type { ModeHold } from '../../../shared/hooks/useModeHold';
import { modeHoldLineOf } from '../../permissions/modeHoldLineOf';
import { LevelThermometer } from './LevelThermometer';
import { LEVEL_COPY, LEVEL_TITLE } from './levelCopy';

type PickParams = {
  readonly next: AutoLevel;
};

type Props = {
  readonly value: AutoLevel;
  readonly reach: string | null;
  readonly pullRequestFrom?: PullRequestFrom | null;
  readonly hold?: ModeHold | null;
  readonly isDisabled: boolean;
  readonly hasShortcut: boolean;
  readonly notice?: ReactNode;
  readonly footer?: ReactNode;
  readonly onPick: (params: PickParams) => void;
};

export const LevelMenu = ({
  value,
  reach,
  pullRequestFrom = null,
  hold = null,
  isDisabled,
  hasShortcut,
  notice,
  footer = null,
  onPick,
}: Props) => {
  const [hovered, setHovered] = useState<AutoLevel | null>(null);
  const shown = hovered ?? value;
  const isPreview = shown !== value;
  const holdLine = hold === null ? null : modeHoldLineOf({ level: shown, hold });
  return (
    <div className="flex flex-col gap-2 p-2">
      <div className="flex items-center justify-between px-2 pt-1 text-meta text-faint-foreground">
        <span>{LEVEL_TITLE}</span>
        {hasShortcut ? (
          <kbd className="font-sans">{shortcutGlyphs('session.permissions')}</kbd>
        ) : null}
      </div>
      {notice}
      <ul className="flex flex-col" onMouseLeave={() => setHovered(null)}>
        {AUTO_LEVELS.map((level) => (
          <li
            key={level}
            onMouseEnter={() => setHovered(level)}
            onFocus={() => setHovered(level)}
            onBlur={() => setHovered(null)}
          >
            <SelectableRow
              selected={level === value}
              isPressed={level === value}
              onClick={() => {
                if (!isDisabled) {
                  onPick({ next: level });
                }
              }}
              className="items-center gap-2 px-2 py-1 text-ui"
            >
              <span className="w-3 text-meta tabular-nums text-muted-foreground">{level}</span>
              <span className="flex-1 text-foreground">{LEVEL_COPY[level].name}</span>
              <LevelThermometer level={level} />
            </SelectableRow>
          </li>
        ))}
      </ul>
      <p
        key={shown}
        aria-live="polite"
        data-level-help={isPreview ? 'preview' : 'picked'}
        className={cn(
          'min-h-10 rounded-md px-2 py-1 text-meta text-foreground motion-safe:animate-text-swap',
          isPreview ? 'bg-muted' : '',
        )}
      >
        {LEVEL_COPY[shown].help}
      </p>
      {holdLine === null ? null : <p className="px-2 text-meta text-foreground">{holdLine}</p>}
      {pullRequestFrom === null ? null : (
        <p
          data-level-pull-request={shown}
          className="flex items-start gap-2 px-2 text-meta text-muted-foreground"
        >
          <span className="flex h-[1lh] shrink-0 items-center">
            <GitPullRequestArrow size={ICON_SIZE.row} aria-hidden />
          </span>
          {pullRequestLineOf({ level: shown, from: pullRequestFrom })}
        </p>
      )}
      {reach === null ? null : (
        <p className="flex items-start gap-2 px-2 text-meta text-muted-foreground">
          <span className="flex h-[1lh] shrink-0 items-center">
            <GitPullRequestArrow size={ICON_SIZE.row} aria-hidden />
          </span>
          {reach}
        </p>
      )}
      {footer}
    </div>
  );
};
