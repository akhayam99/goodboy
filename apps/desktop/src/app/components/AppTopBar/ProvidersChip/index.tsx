import {
  AnchoredPopover,
  Button,
  cn,
  ICON_SIZE,
  PopoverPin,
  Tooltip,
  TOP_BAR_CONTROL,
} from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../shared/utils/names';
import { actionIntentOf } from '../../../../features/actions/actionIntentOf';
import { useLimitsChips } from '../../../../features/providers/hooks/useLimitsChips';
import { openProviderUsage } from '../../../../features/providers/openProviderUsage';
import { useProvidersConnection } from '../../../hooks/useProvidersConnection';
import { useTopBarDropdown } from '../useTopBarDropdown';
import { gaugeChipsOf } from './gaugeChipsOf';
import { ProviderGauge } from './ProviderGauge';
import { ProviderRow } from './ProviderRow';

const OPEN_ACCOUNTS = 'Open Accounts';

type OpenParams = {
  readonly providerId: ProviderId | null;
};

export const ProvidersChip = () => {
  const { chips, nowMs } = useLimitsChips();
  const { hasNoProvider } = useProvidersConnection();
  const dropdown = useTopBarDropdown();
  const { open: isOpen, close, toggle } = dropdown;
  const gauges = gaugeChipsOf({ chips });

  const openUsage = ({ providerId }: OpenParams) => {
    close();
    openProviderUsage({ providerId });
  };

  if (chips.length === 0) {
    return hasNoProvider ? (
      <Tooltip content="Connect a provider">
        <Button
          variant="quiet"
          size="sm"
          aria-label="Connect a provider"
          onClick={() => openUsage({ providerId: null })}
          className={cn(TOP_BAR_CONTROL.height, TOP_BAR_CONTROL.radius, 'shrink-0 px-2')}
        >
          <CONCEPT_ICONS.providers size={ICON_SIZE.control} aria-hidden />
        </Button>
      </Tooltip>
    ) : null;
  }

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={NAMES.providers}
      hasBackdrop
      bodyClassName="max-h-[27rem]"
      trigger={
        <Button
          variant="quiet"
          size="sm"
          onClick={toggle}
          aria-label={NAMES.providers}
          aria-expanded={isOpen}
          className={cn(
            TOP_BAR_CONTROL.height,
            TOP_BAR_CONTROL.radius,
            'shrink-0 gap-tight px-1 font-normal',
            isOpen && 'bg-muted text-foreground',
          )}
        >
          {gauges.shown.map((chip) => (
            <ProviderGauge key={chip.providerId} chip={chip} nowMs={nowMs} />
          ))}
          {gauges.hiddenCount > 0 ? (
            <span className="text-chip tabular-nums text-muted-foreground">{`+${gauges.hiddenCount}`}</span>
          ) : null}
        </Button>
      }
    >
      <PopoverPin edge="start">
        <header className="flex items-center gap-tight px-3 py-2">
          <span className="flex-1 truncate text-heading text-foreground">{NAMES.providers}</span>
          <Button
            variant="quiet"
            size="xs"
            isFlush
            intent={actionIntentOf({ verb: OPEN_ACCOUNTS })}
            onClick={() => openUsage({ providerId: null })}
          >
            {OPEN_ACCOUNTS}
          </Button>
        </header>
      </PopoverPin>
      <ul aria-label={NAMES.providers} className="flex flex-col gap-default px-1 py-2">
        {chips.map((chip) => (
          <ProviderRow key={chip.providerId} chip={chip} nowMs={nowMs} onOpen={openUsage} />
        ))}
      </ul>
    </AnchoredPopover>
  );
};
