import { Button, Notice } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import type { HelperFailure } from '../../../providers/failure/providerFailureTypes';
import { VoiceSignInButton } from '../VoiceSignInButton';

const RETRY = 'Retry';

type Props = {
  readonly failure: HelperFailure;
  readonly isRetrying: boolean;
  readonly onRetry: (() => void) | null;
};

export const VoiceFailureNotice = ({ failure, isRetrying, onRetry }: Props) => (
  <Notice
    tone="danger"
    placement="inline"
    role="alert"
    title={failure.line}
    detail={failure.detail}
    actions={
      <>
        {failure.cause.kind === 'authentication' ? (
          <VoiceSignInButton providerId={failure.providerId} />
        ) : null}
        {onRetry === null ? null : (
          <Button
            variant="quiet"
            size="sm"
            intent={actionIntentOf({ verb: RETRY })}
            aria-label={NAMES.retryVoiceCommand}
            isBusy={isRetrying}
            onClick={onRetry}
          >
            {RETRY}
          </Button>
        )}
      </>
    }
  />
);
