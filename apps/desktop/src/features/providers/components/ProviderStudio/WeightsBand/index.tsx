import { useMemo } from 'react';
import { RotateCcw } from '@goodboy/ui/icons';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import type { WorkspaceId } from '@goodboy/types';
import { Band, Button, ICON_SIZE } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../../store';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { useModelWeights } from '../../../hooks/useModelWeights';
import type { ModelRowHandlers } from './modelTargetOf';
import { OffModels } from './OffModels';
import { WeightColumn } from './WeightColumn';
import { WeightsAnchor } from './WeightsAnchor';
import { weightViewOf } from './weightViewOf';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const RESET_KEY = 'reset-weights';

export const WeightsBand = ({ workspaceId }: Props) => {
  const connected = useAppStore(
    useShallow((state) =>
      state.providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id)
        .filter((id) => MODEL_CATALOGS[id].length > 0),
    ),
  );
  const { weights, hidden, error, move, restore, reset, setOn } = useModelWeights({ workspaceId });
  const { pendingKeys, run } = usePendingAction({ workspaceId });
  const view = useMemo(
    () => weightViewOf({ providers: connected, hidden, weights }),
    [connected, hidden, weights],
  );
  const handlers: ModelRowHandlers = {
    onMove: ({ row, weight }) => move({ provider: row.provider, key: row.key, weight }),
    onReset: ({ row }) => restore({ provider: row.provider, key: row.key }),
    onSwitch: ({ row, isOn }) => setOn({ provider: row.provider, key: row.key, isOn }),
  };

  return (
    <WeightsAnchor rowKey="models-by-weight">
      <Band
        label="Models by weight"
        ariaLabel="Models by weight"
        headingLevel={2}
        inset="content"
        action={
          weights === null ? undefined : (
            <Button
              size="sm"
              {...actionButtonLookOf({ verb: 'modelWeights.reset', variant: 'ghost' })}
              isBusy={pendingKeys.has(RESET_KEY)}
              onClick={() =>
                void run({
                  key: RESET_KEY,
                  failureTitle: "Couldn't reset the weights",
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
          <div className="flex flex-col gap-section">
            <div className="grid grid-cols-1 gap-default @[720px]:grid-cols-3">
              {view.columns.map((column) => (
                <WeightColumn key={column.weight} column={column} handlers={handlers} />
              ))}
            </div>
            <OffModels view={view} handlers={handlers} />
          </div>
        )}
        {error === null ? null : (
          <p role="alert" className="text-meta text-danger">
            {error}
          </p>
        )}
      </Band>
    </WeightsAnchor>
  );
};
