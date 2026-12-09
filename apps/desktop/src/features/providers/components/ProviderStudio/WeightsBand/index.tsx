import { useMemo, useState } from 'react';
import { RotateCcw } from '@goodboy/ui/icons';
import { AUTO_OWN_PROVIDERS } from '@goodboy/core/auto';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { Band, Button, ICON_SIZE } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../../store';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import { useModelWeights } from '../../../hooks/useModelWeights';
import { useProviderPolicy } from '../../../hooks/useProviderPolicy';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { WeightColumn } from './WeightColumn';
import { WeightsAnchor } from './WeightsAnchor';
import { WeightProviderFilter } from './WeightProviderFilter';
import { weightColumnsOf, type ProviderStanding } from './weightColumnsOf';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const RESET_KEY = 'reset-weights';

const HINT =
  'The Lead asks for a weight, never a model. Goodboy picks a model of that weight that has room. Move a model to change its weight, or switch it off.';

export const WeightsBand = ({ workspaceId }: Props) => {
  const [chosen, setChosen] = useState<ReadonlyArray<ProviderId>>([]);
  const connected = useAppStore(
    useShallow((state) =>
      state.providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id)
        .filter((id) => AUTO_OWN_PROVIDERS.includes(id) && MODEL_CATALOGS[id].length > 0),
    ),
  );
  const { rows } = useProviderPolicy({ workspaceId });
  const { weights, hidden, error, move, restore, reset, setOn } = useModelWeights({ workspaceId });
  const { pendingKeys, run } = usePendingAction({ workspaceId });

  const standing = useMemo(
    () =>
      Object.fromEntries(
        rows.map((row): [ProviderId, ProviderStanding] => [
          row.id,
          { state: row.isNew ? 'off' : row.state, isAtLimit: row.isAtLimit },
        ]),
      ),
    [rows],
  );
  const shown = chosen.length === 0 ? connected : connected.filter((id) => chosen.includes(id));
  const columns = useMemo(
    () => weightColumnsOf({ providers: shown, hidden, weights, standing }),
    [shown, hidden, weights, standing],
  );

  return (
    <WeightsAnchor rowKey="models-by-weight">
      <Band
        variant="card"
        label="Models by weight"
        ariaLabel="Models by weight"
        hint={HINT}
        headingLevel={2}
        inset="content"
        action={
          weights === null ? undefined : (
            <Button
              size="sm"
              {...actionButtonLookOf({ verb: 'modelWeights.reset', variant: 'ghost' })}
              disabled={pendingKeys.has(RESET_KEY)}
              onClick={() =>
                void run({
                  key: RESET_KEY,
                  failureTitle: 'Could not reset the weights',
                  task: reset,
                })
              }
            >
              <RotateCcw size={ICON_SIZE.row} aria-hidden />
              Reset to shipped weights
            </Button>
          )
        }
      >
        {connected.length === 0 ? (
          <p className="text-meta text-faint-foreground">
            Connect a provider and its models show here.
          </p>
        ) : (
          <div className="flex flex-col gap-default">
            {connected.length > 1 ? (
              <WeightProviderFilter providers={connected} chosen={chosen} onChange={setChosen} />
            ) : null}
            <div className="grid grid-cols-1 gap-section @[720px]:grid-cols-3">
              {columns.map((column) => (
                <WeightColumn
                  key={column.weight}
                  column={column}
                  isDisabled={false}
                  onMove={({ row, weight }) =>
                    void move({ provider: row.provider, key: row.key, weight })
                  }
                  onReset={(row) => void restore({ provider: row.provider, key: row.key })}
                  onSwitch={({ row, isOn }) =>
                    void setOn({ provider: row.provider, key: row.key, isOn })
                  }
                />
              ))}
            </div>
          </div>
        )}
        {error === null ? null : <p className="text-meta text-danger">{error}</p>}
      </Band>
    </WeightsAnchor>
  );
};
