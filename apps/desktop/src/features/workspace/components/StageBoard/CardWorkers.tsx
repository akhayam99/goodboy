import { ICON_SIZE } from '@goodboy/ui';
import type { ProviderId } from '@goodboy/types';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { PROVIDER_LABEL } from '../../../providers/providerLabel';

type Props = {
  readonly providers: ReadonlyArray<ProviderId>;
};

export const CardWorkers = ({ providers }: Props) =>
  providers.length === 0 ? null : (
    <span data-slot="card-workers" className="flex h-4 shrink-0 items-center gap-1">
      {providers.map((provider) => (
        <span key={provider} className="flex items-center">
          <ProviderGlyph id={provider} size={ICON_SIZE.row} />
          <span className="sr-only">{PROVIDER_LABEL[provider]}</span>
        </span>
      ))}
    </span>
  );
