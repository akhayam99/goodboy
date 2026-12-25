import type { ProviderId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { openProviderConnect } from '../../providers/openProviderConnect';
import { PROVIDER_LABEL } from '../../providers/providerLabel';

type Props = {
  readonly providerId: ProviderId;
};

export const VoiceSignInButton = ({ providerId }: Props) => {
  const connection = useAppStore(
    (state) =>
      state.providers.find((provider) => provider.id === providerId)?.connection ?? 'unknown',
  );
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-label={`Sign in to ${PROVIDER_LABEL[providerId]}`}
      onClick={() => openProviderConnect({ providerId, connection })}
    >
      Sign in
    </Button>
  );
};
