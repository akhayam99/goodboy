// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { aDelegation, aView } from '../auto/testing/autoViewFixtures';
import { browserWorkerOf } from './browserWorkerOf';

const TAB = 'live-1';
const SITE = 'https://analytics.acme.test';

type ScoutParams = {
  readonly key: string;
  readonly state: AutoDelegation['state'];
};

const viewWith = ({ key, state }: ScoutParams) => {
  const base = aDelegation({ key, role: 'scout', state });
  return aView({
    delegations: [
      {
        ...base,
        request: { ...base.request, browser: { url: `${SITE}/`, site: SITE, tabId: TAB } },
      },
    ],
  });
};

const EARLIER = viewWith({ key: 'earlier', state: 'settled' });

describe('the agent named on a lent tab', () => {
  it('is the one at work, not the settled one of an earlier Lead', () => {
    const views = [EARLIER, viewWith({ key: 'now', state: 'running' })];

    expect(browserWorkerOf({ views, agents: [], start: undefined, tabId: TAB })?.step).toBe(
      'working',
    );
  });

  it('is the one of the latest Lead when none is at work', () => {
    const views = [EARLIER, viewWith({ key: 'paused', state: 'settled' })];

    expect(browserWorkerOf({ views, agents: [], start: undefined, tabId: TAB })?.step).toBe(
      'resting',
    );
  });

  it('is the one a click starts now, before any earlier one', () => {
    const next = viewWith({ key: 'next', state: 'awaiting_confirm' });
    const delegationId = next.delegations[0]?.id ?? '';
    const start = {
      delegationId,
      url: `${SITE}/`,
      site: SITE,
      by: 'hand',
      isCovered: false,
      step: 'waiting',
      tabId: TAB,
      generation: 1,
      error: null,
    } as const;

    expect(browserWorkerOf({ views: [EARLIER, next], agents: [], start, tabId: TAB })?.step).toBe(
      'starting',
    );
  });
});
