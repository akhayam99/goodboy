import { browserActLineOf, type BrowserAsk } from '@goodboy/core/auto';
import { isWindows } from '../../../../shared/platform/isWindows';
import { textFieldOf } from '../../../../shared/utils/textFieldOf';

type Params = {
  readonly request: Readonly<Record<string, unknown>>;
  readonly ask: BrowserAsk;
  readonly tabId: string;
  readonly site: string;
};

const RESTARTED_NOTE =
  'Goodboy restarted while you worked, so part of the work may be done. Look at the page before you act and never repeat what is already there.';

export const startedRequestOf = ({
  request,
  ask,
  tabId,
  site,
}: Params): Readonly<Record<string, unknown>> => ({
  ...request,
  browser: {
    url: site === ask.site ? ask.url : `${site}/`,
    site,
    tabId,
    ...(ask.cover !== undefined && { cover: ask.cover }),
    ...(ask.usedMessage !== undefined && { usedMessage: ask.usedMessage }),
  },
  kickoff: [
    textFieldOf({ source: request, key: 'kickoff' }) ?? '',
    ...(ask.isRestarted ? [RESTARTED_NOTE] : []),
    browserActLineOf({ tabId, site, isWindows: isWindows() }),
  ].join('\n\n'),
});
