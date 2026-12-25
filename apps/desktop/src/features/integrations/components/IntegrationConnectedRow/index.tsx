import { useState } from 'react';
import { Chip, ConfirmPopover, ICON_SIZE, IconButton } from '@goodboy/ui';
import { Unplug } from '@goodboy/ui/icons';
import type { IntegrationCredentialId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectIntegrationKeyCheck } from '../../../../store/slices/integrations/selectIntegrationKeyCheck';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import {
  IntegrationGlyph,
  type IntegrationGlyphProvider,
} from '../../../../shared/components/IntegrationGlyph';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';

type Props = {
  readonly provider: IntegrationGlyphProvider;
  readonly primary: string;
  readonly secondary?: string;
  readonly badge?: string;
  readonly credentialId?: IntegrationCredentialId | null;
  readonly disconnectDescription: string;
  readonly hasHeaderDisconnect?: boolean;
  readonly onDisconnect: () => Promise<void>;
};

export const IntegrationConnectedRow = ({
  provider,
  primary,
  secondary,
  badge,
  credentialId = null,
  disconnectDescription,
  hasHeaderDisconnect = false,
  onDisconnect,
}: Props) => {
  const label = integrationLabel({ provider });
  const keyStatus = useAppStore((state) =>
    provider === 'github'
      ? null
      : (selectIntegrationKeyCheck({ state, credentialId })?.status ?? null),
  );
  const reportError = useAppStore((state) => state.reportError);
  const [isArmed, setIsArmed] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const disconnect = async (): Promise<boolean> => {
    setIsBusy(true);
    try {
      await onDisconnect();
      return true;
    } catch (error) {
      void reportError({
        title: `Couldn't disconnect ${label}`,
        error,
        recovery: NOTHING_CHANGED,
        stays: `${label} is still connected.`,
        retry: disconnect,
      });
      return false;
    } finally {
      setIsArmed(false);
      setIsBusy(false);
    }
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center gap-tight rounded-lg bg-subtle px-4 py-2">
        <IntegrationGlyph provider={provider} size={ICON_SIZE.control} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-meta text-foreground">{primary}</span>
          {secondary != null ? (
            <span className="truncate font-mono text-meta text-muted-foreground">{secondary}</span>
          ) : null}
        </div>
        {keyStatus === 'missing' ? <Chip kind="state" tone="danger" label="Key missing" /> : null}
        {keyStatus === 'refused' ? <Chip kind="state" tone="danger" label="Key refused" /> : null}
        {badge != null ? <Chip kind="state" tone="neutral" bordered label={badge} /> : null}
        {hasHeaderDisconnect ? null : (
          <ConfirmPopover
            role="danger"
            icon={<Unplug size={ICON_SIZE.row} aria-hidden />}
            title={`Disconnect ${label}?`}
            description={disconnectDescription}
            confirmLabel={`Disconnect ${label}`}
            isBusy={isBusy}
            isOpen={isArmed}
            onConfirm={async () => {
              await disconnect();
            }}
            onCancel={() => setIsArmed(false)}
            trigger={() => (
              <IconButton
                icon={Unplug}
                label={`Disconnect ${label}`}
                onClick={() => setIsArmed(true)}
                disabled={isBusy}
              />
            )}
          />
        )}
      </div>
    </div>
  );
};
