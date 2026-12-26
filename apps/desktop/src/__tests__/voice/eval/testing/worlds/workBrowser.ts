import type { SessionId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { AUTO_CONFINED_ROLE } from '../../../../../store/slices/turn/confinedRoleOf';
import type { BrowserTab } from '../../../../../store/slices/browser/types';
import type { WorldBuilder } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workMountsOf } from './workMountsOf';

const SEEDED: ReadonlySet<string> = new Set([
  'browser.nextTab',
  'browser.prevTab',
  'browser.pin',
  'browser.reopenTab',
  'browser.openLink',
  'browser.clearSite',
  'browserTab.sendToAgent',
]);

type Params = {
  readonly sessionId: SessionId;
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly position: number;
};

const tabOf = ({ sessionId, id, title, url, position }: Params): BrowserTab => ({
  id,
  sessionId,
  projectId: null,
  url,
  title,
  position,
  createdAt: 1,
  updatedAt: 1,
});

export const workBrowser: WorldBuilder = ({ fx, commandId }) => {
  if (!SEEDED.has(commandId)) {
    return null;
  }
  const sessionId = fx.s2.id;
  const docs = tabOf({
    sessionId,
    id: 'tab-docs',
    title: 'Webhook docs',
    url: 'https://docs.acme.dev/webhooks',
    position: 0,
  });
  const status = tabOf({
    sessionId,
    id: 'tab-status',
    title: 'Status board',
    url: 'https://status.acme.dev',
    position: 1,
  });
  const lead = anAgent({ sessionId, kind: AUTO_CONFINED_ROLE, name: 'Lead', ordinal: 1 });
  return workCaseWorld({
    state: {
      sessionProjectMounts: workMountsOf({ fx }),
      sessionPhaseRuns: { ...fx.state.sessionPhaseRuns, [sessionId]: [fx.a2, lead] },
      browserSessionTabs: { [sessionId]: [docs, status] },
      browserActiveTab: { [sessionId]: docs.id },
      browserShownPin: {},
      browserProjectPins: {},
      browserLiveTabs: { [sessionId]: { [docs.id]: 'live-docs', [status.id]: 'live-status' } },
      drawer: { kind: 'browser', sessionId, payload: null },
      browserClosedTabs: {
        [sessionId]: [{ url: 'https://harborline.dev/retries', title: 'Retry notes' }],
      },
    },
  });
};
