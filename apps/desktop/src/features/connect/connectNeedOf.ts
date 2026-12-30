import type { IntegrationGlyphProvider } from '../../shared/components/IntegrationGlyph';
import type { ConnectNeed } from './connectNeed';

type Params = {
  readonly tool: IntegrationGlyphProvider;
};

export const connectNeedOf = ({ tool }: Params): ConnectNeed =>
  tool === 'slack' ? 'write' : 'read';
