// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../../store/storyHarness';
import { aSlackBinding } from '../../testing/aSlackBinding';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

let SlackAgentPolicy: typeof import('.').SlackAgentPolicy;

beforeAll(async () => {
  await importStore();
  ({ SlackAgentPolicy } = await import('.'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({});
});

afterEach(cleanup);

describe('what agents can read in Slack', () => {
  it('says the second switch opens every public channel, joined or not', () => {
    const workspaceId = nextWorkspaceId();
    render(<SlackAgentPolicy workspaceId={workspaceId} slack={aSlackBinding({ workspaceId })} />);

    expect(screen.queryAllByText(/^Read /).map(({ textContent }) => textContent)).toEqual([
      'Read threads in followed channels',
      'Read other public channels',
    ]);
  });
});
