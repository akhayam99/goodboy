import { Band, Button, EmptyState } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { PlaceSkeleton } from '../../../../../shared/components/PlaceSkeleton';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../../shared/components/conceptIcons';
import { useAppStore } from '../../../../../store';
import { NAMES } from '../../../../../shared/utils/names';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { openConnection } from '../../../../connections/openConnection';
import { SettingRow } from '../../../../settings/settingRow';
import { ProviderPolicyList } from '../../ProviderPolicyList';
import { groupsOfProviders } from './groupsOfProviders';
import { ProviderFold } from './ProviderFold';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const HINT = 'The Lead takes the first provider here that has room.';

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
    <Band variant="card" label="Providers" ariaLabel="Providers" headingLevel={2} inset="content">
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
        <div className="flex flex-col gap-default">
          {groups.lead.length === 0 ? null : (
            <SettingRow label="Provider order" rowKey="provider-order" layout="stacked" help={HINT}>
              <ProviderPolicyList workspaceId={workspaceId} providers={groups.lead} hasReset />
            </SettingRow>
          )}
          {groups.chatOnly.length === 0 ? null : (
            <ProviderFold
              title="Chat only"
              note="The Lead never runs agents here"
              providers={groups.chatOnly}
              countLabel={`${groups.chatOnly.length} connected`}
            />
          )}
          {groups.notConnected.length === 0 ? null : (
            <ProviderFold
              title="Not connected"
              note={`Connect them in ${NAMES.accounts}`}
              providers={groups.notConnected}
              countLabel={`${groups.notConnected.length}`}
              footer={
                <Button
                  size="sm"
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
