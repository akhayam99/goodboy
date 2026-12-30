import { ChevronRight } from '@goodboy/ui/icons';
import { ICON_SIZE, SelectableRow, cn } from '@goodboy/ui';
import type { AddGroup as AddGroupModel, AddTileParams } from '../../model/addTilesOf';
import { AddSetup } from './AddSetup';
import { AddTile } from './AddTile';

type Props = {
  readonly group: AddGroupModel;
  readonly isOpen: boolean;
  readonly openKey: string | null;
  readonly onToggle: () => void;
  readonly onAdd: (params: AddTileParams) => void;
  readonly onDone: (params: AddTileParams) => void;
};

const TILE_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))] gap-tight pb-2';

export const AddGroup = ({ group, isOpen, openKey, onToggle, onAdd, onDone }: Props) => (
  <div
    role="group"
    aria-label={group.label}
    data-add-group={group.domain}
    className="flex min-w-0 flex-col"
  >
    <SelectableRow
      selected={false}
      isExpanded={isOpen}
      onClick={onToggle}
      className="min-h-9 items-center gap-default px-2"
    >
      <span className="shrink-0 text-ui text-foreground">{group.label}</span>
      <span className="min-w-0 flex-1 truncate text-meta text-faint-foreground">{group.hint}</span>
      <span className="shrink-0 text-meta tabular-nums text-faint-foreground">
        {group.tiles.length}
      </span>
      <ChevronRight
        size={ICON_SIZE.row}
        aria-hidden
        className={cn('shrink-0 text-faint-foreground', isOpen && 'rotate-90')}
      />
    </SelectableRow>
    {isOpen ? (
      <div className={TILE_GRID}>
        {group.tiles.map((tile) =>
          tile.key === openKey ? (
            <AddSetup key={tile.key} tile={tile} onDone={() => onDone({ tile })} />
          ) : (
            <AddTile key={tile.key} tile={tile} onAdd={() => onAdd({ tile })} />
          ),
        )}
      </div>
    ) : null}
  </div>
);
