import { providerFlags } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';

type Props = {
  readonly id: ProviderId;
  readonly size: number;
};

export const ProviderMark = ({ id, size }: Props) =>
  providerFlags({ id }).hasBrandLogo ? (
    <ProviderGlyph id={id} size={size} />
  ) : (
    <span
      aria-hidden
      className="flex items-center justify-center text-chip text-foreground"
      style={{ width: size, height: size }}
    >
      {PROVIDER_LABEL[id].charAt(0)}
    </span>
  );
