import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useProviderHealth } from '../../../../shared/hooks/useProviderHealth';
import { ProviderInlineConnect } from '../../../providers/components/ProviderInlineConnect';
import { providerMoveLineOf } from '../../providerMoves/providerMoveLineOf';
import { formatStoppedProcesses } from '../../utils/formatStoppedProcesses';
import type { TranscriptItem } from '../../utils/transcript-items';
import { TranscriptDisclosure } from '../TranscriptDisclosure';
import { TranscriptRowHeader } from '../TranscriptRowHeader';

type Props = {
  readonly item: Extract<TranscriptItem, { kind: 'provider_moved' }>;
  readonly onRefreshAuth: () => void;
};

export const ProviderMovedRow = ({ item, onRefreshAuth }: Props) => {
  const { from, cause, to, model, detail, stopped } = item;
  const health = useProviderHealth({ providerId: from });
  const isMarkedOut = useAppStore(
    (state) => state.providerAvailability[from]?.state === 'signed-out',
  );
  const [isOpen, setIsOpen] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const stoppedLine = formatStoppedProcesses({ stopped });
  const hasDetail = detail !== null || stoppedLine !== null;
  const isSignedOut = isMarkedOut || health.standing === 'signed_out' || health.isBreakerOpen;
  const canSignIn = cause === 'authentication' && isSignedOut && !isConnecting;

  return (
    <TranscriptDisclosure
      tone="neutral"
      open={isOpen || isConnecting}
      data-testid="transcript-provider-moved"
      header={
        <div className="flex min-w-0 items-center gap-tight">
          <TranscriptRowHeader
            tone="neutral"
            open={isOpen}
            preview={providerMoveLineOf({ from, cause, to, model })}
            {...(hasDetail && { onToggle: () => setIsOpen((wasOpen) => !wasOpen) })}
          />
          {canSignIn ? (
            <Button size="xs" variant="secondary" onClick={() => setIsConnecting(true)}>
              Sign in
            </Button>
          ) : null}
        </div>
      }
    >
      {isOpen && detail !== null ? (
        <p className="whitespace-pre-wrap break-words text-meta text-muted-foreground">{detail}</p>
      ) : null}
      {isOpen && stoppedLine !== null ? (
        <p className="text-meta text-muted-foreground">{stoppedLine}</p>
      ) : null}
      {isConnecting ? (
        <ProviderInlineConnect
          providerId={from}
          onDone={() => {
            setIsConnecting(false);
            onRefreshAuth();
          }}
        />
      ) : null}
    </TranscriptDisclosure>
  );
};
