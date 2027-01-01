// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { runA11yCheck } from '../../../../../__tests__/a11y/utils';
import { U24_P_COMPOSER_SCENES } from './p-composer';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

const WAIT = { timeout: 4000 };

const renderScene = (lead: string | null) => {
  window.history.replaceState(null, '', lead === null ? '/' : `/?lead=${lead}`);
  const Scene = U24_P_COMPOSER_SCENES.agentlead;
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('the u24 composer scene', () => {
  it('registers the agent lead scene', () => {
    expect(Object.keys(U24_P_COMPOSER_SCENES)).toEqual(['agentlead']);
  });

  it.each([
    ['stopped', true, false],
    ['context', false, true],
    ['all', true, true],
  ])(
    'keeps the lead above the transcript and the message box inside the fill slot for lead=%s',
    async (lead, hasStopped, hasContext) => {
      const { container } = renderScene(lead);

      const composer = await screen.findByRole('textbox', undefined, WAIT);
      const fill = container.querySelector('[data-slot="pane-fill"]') as HTMLElement;
      expect(fill.contains(composer)).toBe(true);
      expect(screen.queryByText('Started from a fix') !== null).toBe(hasContext);
      expect(container.querySelector('[data-dock-line="stopped"]') !== null).toBe(hasStopped);
      const leadSlot = container.querySelector('[data-slot="pane-lead"]');
      if (hasContext) {
        expect(leadSlot).not.toBeNull();
        expect(leadSlot?.contains(composer)).toBe(false);
      }
    },
  );

  it.each(['stopped', 'context', 'all'])(
    'has no accessibility violation for lead=%s',
    async (lead) => {
      const { container } = renderScene(lead);

      await screen.findByRole('textbox', undefined, WAIT);
      const { violations } = await runA11yCheck(container);

      expect(violations.map((violation) => violation.id)).toEqual([]);
    },
  );
});
