import type { IntegrationGlyphProvider } from '../../shared/components/IntegrationGlyph';

type Params = {
  readonly tool: IntegrationGlyphProvider;
};

const SLACK_WORDS: ReadonlyArray<string> = [
  'Open Slack account',
  'Slack profile',
  'Slack channels',
  'Slack signature',
  'Slack alerts',
  'Tell me when someone names me',
];
const NO_WORDS: ReadonlyArray<string> = [];

export const toolSettingWords = ({ tool }: Params): ReadonlyArray<string> =>
  tool === 'slack' ? SLACK_WORDS : NO_WORDS;
