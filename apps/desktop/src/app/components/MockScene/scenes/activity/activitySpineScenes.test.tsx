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

const leadRunOf = async (): Promise<HTMLElement> => {
  const title = await screen.findByText(LEAD_TITLE);
  const run = title.closest<HTMLElement>('[data-spine-run]');
  if (run === null) {
    throw new Error('The lead run head is not drawn.');
  }
  return run;
};

describe('the Activity spine scenes', () => {
  it('draws without an error strip when the work events cannot be read', async () => {
    renderScene();

    await leadRunOf();

    expect(screen.queryByText("Couldn't load scripts and commands")).toBeNull();
  });

  it('names the lead run by its request and keeps the role in the meta', async () => {
    renderScene();

    const run = await leadRunOf();

    expect(run.textContent).toContain(LEAD_TITLE);
    expect(run.textContent).toContain('Lead, 9 agents');
    expect(screen.queryByText('Lead', { selector: '[data-spine-head] *' })).toBeNull();
  });

  it('opens the run that waits on agents with its lane of signed events', async () => {
    renderScene();

    const run = await leadRunOf();
    const head = run.querySelector<HTMLElement>('[data-spine-head]');
    const lane = Array.from(document.querySelectorAll('[data-spine-event]')).filter((event) =>
      run.contains(event),
    );

    expect(head?.getAttribute('aria-expanded')).toBe('true');
    expect(lane.length).toBeGreaterThan(3);
    expect(run.textContent).toContain('said ok');
    expect(run.textContent).toContain('Lead changed 3 decisions');
    expect(run.textContent).toContain('asked you: How many retries count as stuck?');
  });
});
