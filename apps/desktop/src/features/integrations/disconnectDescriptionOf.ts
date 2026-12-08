import type { IntegrationGlyphProvider } from '../../shared/components/IntegrationGlyph';
import { integrationLabel } from '../../shared/utils/integrationLabel';

type Params = {
  readonly provider: Exclude<IntegrationGlyphProvider, 'github'>;
};

export const disconnectDescriptionOf = ({ provider }: Params): string =>
  `Removes ${integrationLabel({ provider })} from this workspace. Your other workspaces keep it.`;
