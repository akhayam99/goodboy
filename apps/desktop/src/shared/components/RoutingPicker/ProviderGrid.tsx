import type { ReactNode } from 'react';
import { Plus } from '@goodboy/ui/icons';
import type { ProviderId } from '@goodboy/types';
import { cn, IconButton, ICON_SIZE, Tooltip } from '@goodboy/ui';
import { PROVIDER_LABEL } from '../../../features/providers/providerLabel';
import { moveWithArrows } from './moveWithArrows';
import { ProviderGlyph } from './ProviderGlyph';
import { ROUTING_PICKER_CONSTANTS } from './constants';
import { openConnection } from '../../../features/connections/openConnection';

type Props = {
  readonly connectedProviders: ReadonlyArray<ProviderId>;
  readonly activeProvider: ProviderId | null;
  readonly secondaryProvider?: ProviderId | null;
  readonly disableDisconnected?: boolean;
  readonly showDisconnected?: boolean;
  readonly trailing?: ReactNode;
  readonly onSelect: (provider: ProviderId) => void;
  readonly onNavigateProviders?: () => void;
};

export const ProviderGrid = ({
  connectedProviders,
  activeProvider,
  secondaryProvider = null,
  disableDisconnected = false,
  showDisconnected = false,
  trailing,
  onSelect,
  onNavigateProviders,
}: Props) => (
  <div className={ROUTING_PICKER_CONSTANTS.providerChipGroupClassName}>
    <div
      role="group"
      aria-label="Provider"
      onKeyDown={(event) => moveWithArrows({ event, orientation: 'horizontal' })}
      className={ROUTING_PICKER_CONSTANTS.providerGlyphsClassName}
    >
      {ROUTING_PICKER_CONSTANTS.providers
        .filter(
          (id) =>
            showDisconnected ||
            connectedProviders.includes(id) ||
            id === activeProvider ||
            id === secondaryProvider,
        )
        .map((id) => {
          const isConnected = connectedProviders.includes(id);
          const isActive = activeProvider === id;
          const isSecondary = secondaryProvider === id;
          const isDisabled = disableDisconnected && !isConnected;
          return (
            <Tooltip
              key={id}
              content={isConnected ? PROVIDER_LABEL[id] : `${PROVIDER_LABEL[id]} isn't connected`}
            >
              <button
                type="button"
                aria-label={PROVIDER_LABEL[id]}
                aria-pressed={isActive}
                disabled={isDisabled}
                data-roving=""
                onClick={() => onSelect(id)}
                className={cn(
                  'relative inline-flex shrink-0 items-center justify-center rounded-md p-tight text-muted-foreground transition-colors hover:bg-hover hover:text-foreground',
                  isActive && 'bg-selected text-foreground',
                  isSecondary && 'text-foreground ring-1 ring-inset ring-border-soft',
                  isDisabled && 'cursor-not-allowed',
                )}
              >
                <span className={cn('shrink-0', !isConnected && 'opacity-35')}>
                  <ProviderGlyph id={id} size={ICON_SIZE.control} />
                </span>
                {!isConnected ? (
                  <span
                    className="absolute right-1 top-1 size-1.5 rounded-full bg-warning ring-1 ring-subtle"
                    aria-hidden
                  />
                ) : null}
              </button>
            </Tooltip>
          );
        })}
    </div>
    {onNavigateProviders != null && (
      <IconButton
        icon={Plus}
        label="Add provider"
        iconSize={ICON_SIZE.control}
        onClick={() => {
          onNavigateProviders();
          openConnection({ focus: null });
        }}
      />
    )}
    {trailing}
  </div>
);
