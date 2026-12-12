import { Eyebrow } from '@goodboy/ui';
import type { AddGroup as AddGroupModel, AddTileParams } from '../../model/addTilesOf';
import { AddSetup } from './AddSetup';
import { AddTile } from './AddTile';

type Props = {
  readonly group: AddGroupModel;
  readonly openKey: string | null;
  readonly onAdd: (params: AddTileParams) => void;
  readonly onDone: () => void;
};

const TILE_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))] gap-default';

export const AddGroup = ({ group, openKey, onAdd, onDone }: Props) => (
  <div
    role="group"
    aria-label={group.label}
    data-add-group={group.domain}
    className="flex flex-col gap-tight"
  >
    <Eyebrow label={group.label} />
    <p className="text-meta text-faint-foreground">{group.hint}</p>
    <div className={TILE_GRID}>
      {group.tiles.map((tile) =>
        tile.key === openKey ? (
          <AddSetup key={tile.key} tile={tile} onDone={onDone} />
        ) : (
          <AddTile key={tile.key} tile={tile} onAdd={() => onAdd({ tile })} />
        ),
      )}
    </div>
  </div>
);
