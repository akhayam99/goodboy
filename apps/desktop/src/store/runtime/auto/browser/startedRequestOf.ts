import { browserActLineOf, type BrowserAsk } from '@goodboy/core/auto';
import { textFieldOf } from '../../../../shared/utils/textFieldOf';

type Params = {
  readonly request: Readonly<Record<string, unknown>>;
  readonly ask: BrowserAsk;
  readonly tabId: string;
};

const RESTARTED_NOTE =
  'Goodboy restarted while you worked, so part of the work may be done. Look at the page before you act and never repeat what is already there.';

export const startedRequestOf = ({
  request,
  ask,
  tabId,
}: Params): Readonly<Record<string, unknown>> => ({
  ...request,
  browser: { url: ask.url, site: ask.site, tabId },
  kickoff: [
    textFieldOf({ source: request, key: 'kickoff' }) ?? '',
    ...(ask.isRestarted ? [RESTARTED_NOTE] : []),
    browserActLineOf({ tabId, site: ask.site }),
  ].join('\n\n'),
});
