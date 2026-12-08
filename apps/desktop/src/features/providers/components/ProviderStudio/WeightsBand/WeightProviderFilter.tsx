import type { ProviderId } from '@goodboy/types';
import { Chip, ICON_SIZE } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../../shared/components/RoutingPicker/ProviderGlyph';
import { PROVIDER_LABEL } from '../../../providerLabel';

type Props = {
  readonly providers: ReadonlyArray<ProviderId>;
  readonly chosen: ReadonlyArray<ProviderId>;
  readonly onChange: (chosen: ReadonlyArray<ProviderId>) => void;
};

type ToggleParams = {
  readonly provider: ProviderId;
};

export const WeightProviderFilter = ({ providers, chosen, onChange }: Props) => {
  const isAll = chosen.length === 0;
  const toggle = ({ provider }: ToggleParams) => {
    const next = chosen.includes(provider)
      ? chosen.filter((id) => id !== provider)
      : [...chosen, provider];
    onChange(next.length === providers.length ? [] : next);
  };
  return (
    <div role="group" aria-label="Show providers" className="flex flex-wrap gap-tight">
      <Chip
        as="button"
        kind="reference"
        tone={isAll ? 'primary' : 'neutral'}
        label="All"
        ariaPressed={isAll}
        onClick={() => onChange([])}
      />
      {providers.map((provider) => (
        <Chip
          key={provider}
          as="button"
          kind="reference"
          tone={chosen.includes(provider) ? 'primary' : 'neutral'}
          icon={<ProviderGlyph id={provider} size={ICON_SIZE.row} />}
          label={PROVIDER_LABEL[provider]}
          ariaPressed={chosen.includes(provider)}
          onClick={() => toggle({ provider })}
        />
      ))}
    </div>
  );
};
