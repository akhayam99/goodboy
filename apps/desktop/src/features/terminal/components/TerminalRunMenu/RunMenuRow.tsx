import { Play, Square, Star } from '@goodboy/ui/icons';
import { Chip, ICON_SIZE, IconButton, Tooltip, cn } from '@goodboy/ui';
import type { MouseEvent } from 'react';
import { ownBrowserClickWord } from '../../../browser/ownBrowserClickWord';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import type { RunMenuRow as Row } from '../../runMenuGroupsOf';
import { RunMenuGlyph } from './RunMenuGlyph';
import { RunMenuRowMenu } from './RunMenuRowMenu';

type Props = {
  readonly row: Row;
  readonly isSelected: boolean;
  readonly onSelect: () => void;
  readonly onActivate: () => void;
  readonly onRun: () => void;
  readonly onStop: () => void;
  readonly onPin: () => void;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
  readonly onOpenPort: (event: MouseEvent<HTMLElement>) => void;
};

export const RunMenuRow = ({
  row,
  isSelected,
  onSelect,
  onActivate,
  onRun,
  onStop,
  onPin,
  onEdit,
  onDelete,
  onOpenPort,
}: Props) => {
  const { script, lastRun, isPinned } = row;
  const isRunning = lastRun?.glyph === 'running';
  const meta = lastRun === null ? '' : joinFacts({ facts: [lastRun.word, lastRun.detail] });
  return (
    <div
      role="option"
      aria-selected={isSelected}
      aria-label={script.name}
      data-script-key={script.key}
      onMouseEnter={onSelect}
      onClick={onActivate}
      className={cn(
        'group flex min-h-8 cursor-pointer items-center gap-tight rounded-md px-2',
        isSelected && 'bg-selected',
      )}
    >
      <span aria-hidden className="flex size-5 shrink-0 items-center justify-center">
        <RunMenuGlyph glyph={lastRun?.glyph ?? null} />
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-tight">
        <span className="min-w-0 truncate text-ui text-foreground">{script.name}</span>
        <span className="min-w-0 flex-1 truncate text-code text-faint-foreground">
          {script.invocation}
        </span>
      </span>
      {row.port === null ? null : (
        <Tooltip
          content={`Open localhost:${row.port} beside the session. ${ownBrowserClickWord()} opens your browser`}
        >
          <Chip
            as="button"
            kind="id"
            tone="info"
            label={`:${row.port}`}
            ariaLabel={`Open localhost:${row.port}`}
            onClick={(event) => {
              event.stopPropagation();
              onOpenPort(event);
            }}
          />
        </Tooltip>
      )}
      {row.port === null && row.expectedPort !== null ? (
        <Chip kind="id" tone="neutral" label={`:${row.expectedPort}`} />
      ) : null}
      {meta === '' ? null : (
        <span
          className={cn(
            'shrink-0 truncate text-meta tabular-nums',
            lastRun?.glyph === 'failed' ? 'text-danger' : 'text-muted-foreground',
          )}
        >
          {meta}
        </span>
      )}
      <span
        className="flex shrink-0 items-center"
        onClick={(event) => event.stopPropagation()}
        role="presentation"
      >
        <IconButton
          size="xs"
          variant="ghost"
          icon={isRunning ? Square : Play}
          iconSize={ICON_SIZE.row}
          label={isRunning ? `Stop ${script.name}` : `Run ${script.name}`}
          onClick={isRunning ? onStop : onRun}
        />
        <IconButton
          size="xs"
          variant="ghost"
          icon={Star}
          iconSize={ICON_SIZE.row}
          label={isPinned ? `Unpin ${script.name}` : `Pin ${script.name}`}
          aria-pressed={isPinned}
          onClick={onPin}
        />
        {script.kind === 'saved' && script.savedId !== null ? (
          <RunMenuRowMenu name={script.name} onEdit={onEdit} onDelete={onDelete} />
        ) : null}
      </span>
    </div>
  );
};
