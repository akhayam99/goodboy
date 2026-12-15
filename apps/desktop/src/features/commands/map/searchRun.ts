import { requestPalette } from '../../palette/requestPalette';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type SearchArgs = {
  readonly query: string;
};

export const SEARCH_RUN: AnyVoiceCommand = commandFromStoreWrite<SearchArgs>({
  command: {
    id: 'search.run',
    area: 'navigation',
    page: 'anywhere',
    args: { query: { kind: 'text' } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['cerca doppio accredito', 'cerca nei file'],
      en: ['search for double credit', 'find in the code'],
    },
    pre: ({ args }) => (args.query.trim() === '' ? { reason: 'Say what to search for.' } : null),
    describe: ({ args }) => `Search for ${args.query}`,
    run: async ({ args }) => {
      requestPalette({ mode: 'search', query: args.query.trim() });
      return { isOk: true, touched: [] };
    },
  },
});
