import { Button, Notice } from '@goodboy/ui';
import { ObjectActionVerb } from '../../../../actions/ObjectActionVerb';
import type { ProviderActionTarget } from '../../../../actions/types';
import type { ProviderDisplayInfo } from '../../../providers';
import { useNow } from '../../../../../shared/hooks/useNow';
import { useProviderHealth } from '../../../../../shared/hooks/useProviderHealth';
import { useProviderAvailability } from '../../../hooks/useProviderAvailability';
import {
  availabilityBody,
  availabilityTitle,
  breakerBody,
  breakerTitle,
  cannotCheckBody,
  cannotCheckTitle,
} from '../../../providerHealthCopy';

const CLOCK_MS = 60_000;

type Props = {
  readonly info: ProviderDisplayInfo;
  readonly isChecking: boolean;
  readonly onCheckAgain: () => void;
  readonly target: ProviderActionTarget;
};

export const ProviderHealthNotice = ({ info, isChecking, onCheckAgain, target }: Props) => {
  const health = useProviderHealth({ providerId: info.id });
  const availability = useProviderAvailability({ providerId: info.id });
  const nowMs = useNow(CLOCK_MS);
  if (health.isBreakerOpen) {
    return (
      <Notice
        tone="danger"
        placement="inline"
        role="alert"
        title={breakerTitle({ providerId: info.id, health })}
        body={breakerBody({ providerId: info.id })}
        detail={health.lastRefusal}
        actions={<ObjectActionVerb target={target} actionId="provider.reauth" />}
      />
    );
  }
  if (
    availability !== undefined &&
    (availability.state === 'signed-out' ||
      availability.state === 'rate-limited' ||
      availability.state === 'down') &&
    health.standing !== 'cannot_check'
  ) {
    return (
      <Notice
        tone={availability.state === 'signed-out' ? 'danger' : 'info'}
        placement="inline"
        role="status"
        title={availabilityTitle({ providerId: info.id, availability })}
        body={availabilityBody({ availability, nowMs })}
        actions={
          availability.state === 'signed-out' ? (
            <ObjectActionVerb target={target} actionId="provider.reauth" />
          ) : (
            <Button size="sm" variant="ghost" disabled={isChecking} onClick={onCheckAgain}>
              Check again
            </Button>
          )
        }
      />
    );
  }
  if (health.standing !== 'cannot_check') {
    return null;
  }
  return (
    <Notice
      tone="info"
      placement="inline"
      role="status"
      title={cannotCheckTitle({ providerId: info.id })}
      body={cannotCheckBody({ health, nowMs })}
      actions={
        <Button size="sm" variant="ghost" disabled={isChecking} onClick={onCheckAgain}>
          Check again
        </Button>
      }
    />
  );
};
