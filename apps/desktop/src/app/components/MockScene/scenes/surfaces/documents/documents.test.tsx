// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { DOCUMENTS_READING_SCENES } from './documents';

const SCENE_WAIT = { timeout: 5000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(cleanup);

describe('document reading scenes', () => {
  it.each(Object.keys(DOCUMENTS_READING_SCENES))('draws the text of %s', async (id) => {
    const Scene = MOCK_SCENES[id];
    if (Scene === undefined) {
      throw new Error(`no scene ${id}`);
    }
    const { container } = render(<Scene />);

    await waitFor(
      () =>
        expect(
          container.querySelector(
            '[data-testid="artifact-document"] p, [data-testid="artifact-prose"] p',
          ),
        ).not.toBeNull(),
      SCENE_WAIT,
    );
  });
});
