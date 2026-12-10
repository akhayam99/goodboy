// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { LEAD_TRANSCRIPT_SCENES } from './lead-transcript';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

describe('the lead transcript scenes', () => {
  it.each(Object.entries(LEAD_TRANSCRIPT_SCENES))(
    '%s draws every turn once, the long edit inside its column',
    async (name) => {
      const Scene = LEAD_TRANSCRIPT_SCENES[name];
      const { container, findByText } = render(
        <ToastProvider>
          <Scene />
        </ToastProvider>,
      );

      await findByText('docs: explain retry keys');
      expect(container.querySelectorAll('[data-turn]').length).toBe(3);
      const edit = container.querySelector('[data-lead-edit]');
      expect(edit?.querySelector('[data-lead-edit-name]')?.textContent).toBe('README.md');
    },
  );
});
