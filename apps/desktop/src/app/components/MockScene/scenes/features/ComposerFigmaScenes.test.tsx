// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { queueOnlyInvoke } from '../../../../../test/queueOnlyInvoke';
import { MOCK_SCENES } from '../../registry';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command?: unknown, args?: unknown) =>
    queueOnlyInvoke({ command, args }),
  );
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type MountParams = {
  readonly id: string;
};

const mount = async ({ id }: MountParams) => {
  const Scene = MOCK_SCENES[id];
  if (Scene === undefined) {
    throw new Error(`no scene ${id}`);
  }
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(6_000);
  });
};

describe('the composer Figma scenes', () => {
  it('shows the link field inside the open + menu', async () => {
    await mount({ id: 'features-composer-figma-field' });
    screen.getByLabelText('Figma frame link');
  });

  it('shows the inline error and keeps the typed link', async () => {
    await mount({ id: 'features-composer-figma-error' });
    screen.getByText('Only figma.com links can be linked.');
    expect(screen.getByLabelText('Figma frame link')).toHaveProperty(
      'value',
      'https://example.test/design/AcmeFileKey123/Harborline?node-id=12-34',
    );
  });

  it('shows the Figma design chip in the composer', async () => {
    await mount({ id: 'features-composer-figma-chip' });
    const chip = screen.getByTestId('figma-design-chip');
    expect(chip.textContent).toContain('Figma design');
  });
});
