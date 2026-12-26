import { Band, Button, EmptyState } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { PlaceSkeleton } from '../../../../../shared/components/PlaceSkeleton';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../../shared/components/conceptIcons';
import { useAppStore } from '../../../../../store';
import { NAMES } from '../../../../../shared/utils/names';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { openConnection } from '../../../../connections/openConnection';
import { ProviderPolicyList } from '../../ProviderPolicyList';
import { WeightsAnchor } from '../WeightsBand/WeightsAnchor';
import { groupsOfProviders } from './groupsOfProviders';
import { ProviderFold } from './ProviderFold';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const HINT = 'The first one with room gets the work.';

export const ProvidersBand = ({ workspaceId }: Props) => {
  const connected = useAppStore(
    useShallow((state) =>
      state.providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id),
    ),
  );
  const hasProbed = useAppStore((state) => state.providerProbeSeq > 0);
  const groups = groupsOfProviders({ connected });
  const isKnown = hasProbed || connected.length > 0;

  return (
    <Band label="Order" ariaLabel="Order" headingLevel={2} inset="content">
      {!isKnown ? (
        <PlaceSkeleton shape="rows" label="Reading providers" />
      ) : connected.length === 0 ? (
        <EmptyState
          size="section"
          icon={CONCEPT_ICONS.providers}
          tone={CONCEPT_TONE.providers}
          title="No providers connected"
        />
      ) : (
        <div className="flex flex-col gap-tight">
          {groups.lead.length === 0 ? null : (
            <WeightsAnchor rowKey="provider-order">
              <p className="text-ui text-muted-foreground">{HINT}</p>
              <ProviderPolicyList workspaceId={workspaceId} providers={groups.lead} hasReset />
            </WeightsAnchor>
          )}
          {groups.notConnected.length === 0 ? null : (
            <ProviderFold
              title="Not connected"
              providers={groups.notConnected}
              footer={
                <Button
                  size="sm"
                  className="self-start"
                  {...actionButtonLookOf({ verb: 'connections.open', variant: 'ghost' })}
                  onClick={() => openConnection({ focus: null })}
                >
                  Open {NAMES.accounts}
                </Button>
              }
            />
          )}
        </div>
      )}
    </Band>
  );
};
