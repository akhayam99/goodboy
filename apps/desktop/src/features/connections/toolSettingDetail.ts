import type { IntegrationGlyphProvider } from '../../shared/components/IntegrationGlyph';

type Params = {
  readonly tool: IntegrationGlyphProvider;
};

export const toolSettingDetail = ({ tool }: Params): string | null =>
  tool === 'slack' ? 'Key, channels, alerts, signature of agents' : null;
