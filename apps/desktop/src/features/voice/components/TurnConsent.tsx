import { brandId, type VoiceTurnItem, type WorkspaceId } from '@goodboy/types';
import type { VoicePorts } from '../../commands/voicePorts';
import { useAppStore } from '../../../store';
import { ConsentItem } from '../privateReads/ConsentItem';
import { CONSENT_READS } from '../privateReads/consentReads';

type Props = {
  readonly item: Extract<VoiceTurnItem, { readonly kind: 'consent' }>;
  readonly turnId: string;
  readonly ports: VoicePorts;
};

export const TurnConsent = ({ item, turnId, ports }: Props) => {
  const workspaceId = useAppStore((state) => state.voiceTurns[turnId]?.workspaceId ?? null);
  const read = CONSENT_READS.find(({ id }) => id === item.read);
  return read === undefined ? null : (
    <ConsentItem
      read={read}
      turnId={turnId}
      workspaceId={workspaceId === null ? null : brandId<WorkspaceId>({ value: workspaceId })}
      isAboutProviders={item.providers.length > 0}
      ports={ports}
    />
  );
};
