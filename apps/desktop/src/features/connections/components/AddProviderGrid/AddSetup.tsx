import { customProviderMark } from '@goodboy/core/providers';
import type { AddTile } from '../../model/addTilesOf';
import { AddAcpAgentForm } from '../AcpAgents/AddAcpAgentForm';
import { AddCustomProviderForm } from '../CustomProviders/AddCustomProviderForm';

type Props = {
  readonly tile: AddTile;
  readonly onDone: () => void;
};

export const AddSetup = ({ tile, onDone }: Props) => (
  <div
    data-add-setup={tile.key}
    className="col-span-full flex flex-col gap-default rounded-lg border border-border-soft bg-subtle p-default"
  >
    <span className="flex items-center gap-tight">
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-md bg-fill text-ui text-muted-foreground"
      >
        {customProviderMark({ name: tile.name })}
      </span>
      <span className="text-ui text-foreground">{tile.name}</span>
    </span>
    {tile.kind === 'agent' ? <AddAcpAgentForm preset={tile.preset} onDone={onDone} /> : null}
    {tile.kind === 'api' ? <AddCustomProviderForm preset={tile.preset} onDone={onDone} /> : null}
  </div>
);
