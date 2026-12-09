import { SelectableRow } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import type { IntegrationGlyphProvider } from '../../../../shared/components/IntegrationGlyph';
import { formatInteger } from '../../../../shared/utils/formatInteger';
import { useAppStore } from '../../../../store';
import { selectFollowedChannelCount } from '../../../../store/slices/integrations/selectFollowedChannelCount';
import { selectToolUseCount } from '../../../../store/slices/integrations/selectToolUseCount';
import type { ToolUseRowModel } from '../../model/toolUseRowsOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tool: IntegrationGlyphProvider;
  readonly row: ToolUseRowModel;
  readonly isPaused: boolean;
  readonly onOpen: () => void;
};

type ValueParams = {
  readonly count: number | null;
  readonly isPaused: boolean;
};

const valueTextOf = ({ count, isPaused }: ValueParams): string | null => {
  if (isPaused) {
    return 'Paused';
  }
  return count === null ? null : formatInteger(count);
};

export const ToolUseRow = ({ workspaceId, tool, row, isPaused, onOpen }: Props) => {
  const { source } = row;
  const count = useAppStore((state) =>
    source.kind === 'channels'
      ? selectFollowedChannelCount({ state, workspaceId })
      : selectToolUseCount({ state, workspaceId, tool, use: source.use }),
  );
  const value = valueTextOf({ count, isPaused });

  return (
    <SelectableRow
      selected={false}
      onClick={onOpen}
      ariaLabel={value === null ? row.label : `${row.label}, ${value}`}
      className="items-center gap-tight px-2 py-2"
    >
      <span className="min-w-0 flex-1 truncate text-ui text-foreground">{row.label}</span>
      {value === null ? null : (
        <span
          data-tool-use-value=""
          className={
            isPaused
              ? 'shrink-0 text-ui text-muted-foreground'
              : 'shrink-0 text-ui tabular-nums text-foreground'
          }
        >
          {value}
        </span>
      )}
    </SelectableRow>
  );
};
