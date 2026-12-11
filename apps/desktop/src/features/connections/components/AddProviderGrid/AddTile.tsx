import { customProviderMark } from '@goodboy/core/providers';
import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import type { AddTile as AddTileModel } from '../../model/addTilesOf';

type Props = {
  readonly tile: AddTileModel;
  readonly onAdd: () => void;
};

export const AddTile = ({ tile, onAdd }: Props) => (
  <div
    data-add-tile={tile.key}
    className="flex min-w-0 items-center gap-tight rounded-lg border border-border-soft bg-subtle p-tight"
  >
    {tile.kind === 'provider' ? (
      <ProviderGlyph id={tile.id} />
    ) : (
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-md bg-fill text-ui text-muted-foreground"
      >
        {customProviderMark({ name: tile.name })}
      </span>
    )}
    <span className="min-w-0 flex-1 truncate text-ui text-foreground">{tile.name}</span>
    {tile.kind === 'later' ? (
      <span className="shrink-0 text-meta text-faint-foreground">Later</span>
    ) : (
      <Button
        size="sm"
        variant="quiet"
        intent={actionIntentOf({ verb: 'add' })}
        aria-label={`Add ${tile.name}`}
        onClick={onAdd}
      >
        Add
      </Button>
    )}
  </div>
);
