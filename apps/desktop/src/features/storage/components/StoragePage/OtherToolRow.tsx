import { FolderOpen } from '@goodboy/ui/icons';
import type { ProviderId } from '@goodboy/types';
import { BandRow, Button, cn, ICON_SIZE, Meter } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';

import { formatBytes } from '../../../../shared/utils/formatBytes';
import { formatInteger } from '../../../../shared/utils/formatInteger';
import { revealLabelOf } from '../../../../shared/utils/revealLabelOf';
import type { OtherToolId, OtherToolUsage } from '../../otherTools';
import { OTHER_TOOL_COLUMN } from './otherToolColumns';

type ToolMeta = {
  readonly name: string;
  readonly provider: ProviderId;
  readonly noun: string;
};

const TOOL_META: Readonly<Record<OtherToolId, ToolMeta>> = {
  'claude-code': { name: 'Claude Code', provider: 'anthropic', noun: 'session' },
  codex: { name: 'Codex', provider: 'codex', noun: 'session' },
  cursor: { name: 'Cursor', provider: 'cursor', noun: 'chat' },
};

const MIN_BAR_PERCENT = 2;

type Props = {
  readonly tool: OtherToolUsage;
  readonly onReveal: (tool: OtherToolUsage) => void;
};

export const OtherToolRow = ({ tool, onReveal }: Props) => {
  const meta = TOOL_META[tool.id];
  const share =
    tool.bytes === 0
      ? 0
      : Math.max(MIN_BAR_PERCENT, Math.round((tool.goodboyBytes / tool.bytes) * 100));
  return (
    <BandRow className={cn('grid gap-tight', OTHER_TOOL_COLUMN.grid)}>
      <span aria-hidden className="flex size-7 items-center justify-center rounded-md bg-subtle">
        <ProviderGlyph id={meta.provider} size={ICON_SIZE.control} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-ui text-foreground">{meta.name}</span>
        <span className="truncate font-mono text-meta text-faint-foreground">
          {tool.displayPath}
        </span>
      </span>
      <span className={OTHER_TOOL_COLUMN.count}>
        {formatInteger(tool.sessions)} {tool.sessions === 1 ? meta.noun : `${meta.noun}s`}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <Meter label={`${share}% from Goodboy sessions`} value={share} size="xs" />
        <span className="flex min-w-0 items-baseline gap-2">
          <span className={OTHER_TOOL_COLUMN.size}>{formatBytes({ bytes: tool.bytes })}</span>
          <span className="whitespace-nowrap text-meta tabular-nums text-faint-foreground">
            {`${formatBytes({ bytes: tool.goodboyBytes })} from Goodboy`}
          </span>
        </span>
      </span>
      <Button
        variant="ghost"
        size="sm"
        aria-label={revealLabelOf({ target: meta.name })}
        onClick={() => onReveal(tool)}
      >
        <FolderOpen size={ICON_SIZE.row} aria-hidden />
        {revealLabelOf()}
      </Button>
    </BandRow>
  );
};
