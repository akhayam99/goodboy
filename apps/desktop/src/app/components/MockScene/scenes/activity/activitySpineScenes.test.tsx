// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../../../features/actions/components/ObjectMenuProvider';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../test/fakeResizeObserver';
import { ActivitySpineSessionScene } from './ActivitySpineSessionScene';

const LEAD_TITLE = 'Fix the duplicate credit on retried webhooks';

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation(async () => {
    throw new TypeError("Cannot read properties of undefined (reading 'invoke')");
  });
});

afterEach(cleanup);

const renderScene = () =>
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <ActivitySpineSessionScene state="working" />
      </ObjectMenuProvider>
    </ToastProvider>,
  );

const requestOf = async (): Promise<HTMLElement> => {
  const title = await screen.findByText(LEAD_TITLE);
  const run = title.closest<HTMLElement>('[data-work-entry]');
  if (run === null) {
    throw new Error('The request is not drawn.');
  }
  return run;
};

describe('the Activity spine scenes', () => {
  it('draws without an error strip when the work events cannot be read', async () => {
    renderScene();

    await requestOf();

    expect(screen.queryByText("Couldn't load scripts and commands")).toBeNull();
  });

  it('opens the request that waits on you, with the agents that worked on it', async () => {
    renderScene();

    const request = await requestOf();
    const head = request.querySelector<HTMLElement>('[data-run-head]');

    expect(head?.getAttribute('aria-expanded')).toBe('true');
    expect(head?.getAttribute('aria-label')).toMatch(/^Request, 9 agents, needs you\. /);
    expect(request.querySelectorAll('[data-run-agent]').length).toBeGreaterThan(3);
    expect(request.textContent).toContain('How many retries count as stuck?');
  });

  it('keeps the decisions of its agents inside the request, and never says ok', async () => {
    renderScene();

    const request = await requestOf();

    expect(request.textContent).toContain('changed 3 decisions');
    expect(document.body.textContent).not.toContain('said ok');
  });
});
