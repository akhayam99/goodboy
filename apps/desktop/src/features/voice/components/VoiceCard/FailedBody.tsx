import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import type { CardView } from '../../cardViewOf';
import { useRetryUnloadedPhrase } from '../../hooks/useRetryUnloadedPhrase';
import { VoiceSignInButton } from '../VoiceSignInButton';
import { useVoicePorts } from '../../hooks/useVoicePorts';

const RETRY = 'Retry';

type Props = {
  readonly view: Extract<CardView, { readonly kind: 'failed' }>;
};

export const FailedBody = ({ view }: Props) => {
  const ports = useVoicePorts();
  const retryPhrase = useRetryUnloadedPhrase();
  return (
    <div className="flex min-w-0 flex-col items-start gap-tight">
      <p className="line-clamp-3 text-prose text-foreground">{view.reason}</p>
      {view.signIn === undefined ? null : <VoiceSignInButton providerId={view.signIn} />}
      {view.retry === null ? null : (
        <Button
          variant="quiet"
          size="sm"
          isFlush
          intent={actionIntentOf({ verb: RETRY })}
          aria-label={NAMES.retryVoiceCommand}
          onClick={() => {
            if (view.retry === 'phrase') {
              retryPhrase({ heardId: view.id });
              return;
            }
            void useAppStore.getState().retryHistoryEntry({ entryId: view.id, ports });
          }}
        >
          {RETRY}
        </Button>
      )}
    </div>
  );
};
