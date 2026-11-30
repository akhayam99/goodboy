import type { LimitsChip } from '@goodboy/core/providers';
import { ICON_SIZE, SelectableRow, tintClasses } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { openProviderUsage } from '../../../../features/providers/openProviderUsage';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';
import { NAMES } from '../../../../shared/utils/names';
import { LimitsBars } from '../LimitsStrip/LimitsBars';
import { NowGroup } from './NowGroup';
import { usageValueOf } from './usageValueOf';

type Props = {
  readonly chips: ReadonlyArray<LimitsChip>;
  readonly nowMs: number;
  readonly hasNoProvider: boolean;
  readonly onClose: () => void;
};

const ROW = 'min-h-8 items-center gap-2 rounded-sm px-2 text-meta';

export const NowUsageGroup = ({ chips, nowMs, hasNoProvider, onClose }: Props) => (
  <NowGroup label={NAMES.usage} tone="neutral">
    {chips.map((chip) => (
      <li key={chip.providerId}>
        <SelectableRow
          selected={false}
          ariaLabel={`${PROVIDER_LABEL[chip.providerId]} usage, ${usageValueOf({ chip, nowMs })}`}
          onClick={() => {
            onClose();
            openProviderUsage({ providerId: chip.providerId });
          }}
          className={ROW}
        >
          <ProviderGlyph id={chip.providerId} size={ICON_SIZE.row} />
          <span className="w-21 truncate text-left text-foreground">
            {PROVIDER_LABEL[chip.providerId]}
          </span>
          <LimitsBars
            state={chip.state}
            windows={chip.windows}
            isStale={chip.isStale}
            className="w-15"
          />
          <span className="flex-1 truncate text-right text-meta text-faint-foreground">
            {usageValueOf({ chip, nowMs })}
          </span>
        </SelectableRow>
      </li>
    ))}
    {hasNoProvider ? (
      <li>
        <SelectableRow
          selected={false}
          onClick={() => {
            onClose();
            openProviderUsage({ providerId: null });
          }}
          className={ROW}
        >
          <CONCEPT_ICONS.providers
            size={ICON_SIZE.row}
            aria-hidden
            className={tintClasses('warning').icon}
          />
          <span className="flex-1 truncate text-left text-foreground">Connect a provider</span>
          <span className="text-faint-foreground">{NAMES.accounts}</span>
        </SelectableRow>
      </li>
    ) : null}
  </NowGroup>
);
