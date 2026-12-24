// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { AutoGuideView, AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { brandId, type AutoDelegationId } from '@goodboy/types';
import {
  FIXTURE_ROOT,
  FIXTURE_SESSION,
  aDelegation,
  aView,
  anArtifactRow,
} from '../../../../auto/testing/autoViewFixtures';
import { LeadSteps } from './index';

let useAppStore: StoryStore;

const GUIDE: AutoGuideView = {
  workflowId: 'workflow-feature',
  name: 'Ship a feature',
  check: 'passed',
  steps: [
    { name: 'Find what it touches', role: 'scout' },
    { name: 'Build it', role: 'implementer' },
  ],
  deviations: [
    { change: 'skipped', step: 'Find what it touches', reason: 'findings carried over' },
    { change: 'added', step: 'Add a rounding mode flag', reason: 'Both modes are needed.' },
  ],
};

const show = (view: AutoTreeView) => {
  useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
  return render(<LeadSteps sessionId={FIXTURE_SESSION} rootAgentId={FIXTURE_ROOT} />);
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
});

describe('LeadSteps', () => {
  it('brings the step at work into view', () => {
    const scroll = vi
      .spyOn(Element.prototype, 'scrollIntoView')
      .mockImplementation(() => undefined);
    show({
      ...aView({
        delegations: [aDelegation({ key: 'build', role: 'implementer', state: 'running' })],
      }),
      guide: GUIDE,
    });

    const running = document.querySelector('li[data-step-state="running"]');
    expect(running).not.toBeNull();
    expect(scroll.mock.contexts).toEqual([running]);
    scroll.mockRestore();
  });

  it('lists the usual steps with the skipped and the added ones marked', () => {
    show({ ...aView(), guide: GUIDE });

    screen.getByRole('region', { name: 'Usual steps' });
    const items = [...document.querySelectorAll('li[data-step-state]')];
    expect(items.map((item) => item.getAttribute('data-step-state'))).toEqual([
      'skipped',
      'queued',
      'added',
    ]);
    screen.getByRole('button', {
      name: 'Find what it touches. Skipped: findings carried over',
    });
    screen.getByRole('button', { name: 'Add a rounding mode flag. Added: Both modes are needed.' });
  });

  it('keeps a dropped step in its place on the one line, with the reason on its name', () => {
    const plan = anArtifactRow({
      id: 'artifact-plan',
      kind: 'plan',
      title: 'Keep survey answers',
      sourceText: [
        '## Steps',
        '',
        '- 1 Find why answers are lost: read the resume call',
        '- 3 Fix the api: patch payments-api',
        '',
        '## Dropped',
        '',
        '- 2 Fix the client: not needed after the api fix',
      ].join('\n'),
    });
    const owned = {
      ...plan,
      artifact: {
        ...plan.artifact,
        ownerDelegationId: brandId<AutoDelegationId>({ value: 'lead-plan-artifact-plan' }),
      },
    };
    const first = aDelegation({
      key: 'one',
      role: 'scout',
      state: 'settled',
      outcome: 'completed',
    });
    show({
      ...aView({
        artifacts: [owned],
        delegations: [{ ...first, request: { ...first.request, step: '1' } }],
      }),
    });

    screen.getByRole('region', { name: 'Plan' });
    const items = [...document.querySelectorAll('li[data-step-state]')];
    expect(items.map((item) => item.getAttribute('data-step-state'))).toEqual([
      'done',
      'dropped',
      'queued',
    ]);
    screen.getByRole('button', { name: 'Fix the client. Dropped: not needed after the api fix' });
    expect(screen.queryByText('not needed after the api fix')).toBeNull();
  });

  it('draws nothing for a run with no workflow', () => {
    show({ ...aView(), guide: null });

    expect(screen.queryByRole('region', { name: 'Usual steps' })).toBeNull();
  });
});
