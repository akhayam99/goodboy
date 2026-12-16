import type { IntegrationGlyphProvider } from '../../../shared/components/IntegrationGlyph';

type ToolParams = {
  readonly choice: string;
};

const TOOLS: ReadonlyArray<IntegrationGlyphProvider> = [
  'github',
  'gitlab',
  'bitbucket',
  'linear',
  'jira',
  'slack',
  'sentry',
];

export const INTEGRATION_CHOICES: ReadonlyArray<string> = TOOLS;

export const integrationToolOf = ({ choice }: ToolParams): IntegrationGlyphProvider | null =>
  TOOLS.find((tool) => tool === choice.toLowerCase()) ?? null;
