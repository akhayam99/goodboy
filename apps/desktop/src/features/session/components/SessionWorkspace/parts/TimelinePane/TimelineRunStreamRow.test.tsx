// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../../../actions/components/ObjectMenuProvider';
import {
  SESSION,
  seedActivityRunScene,
} from '../../../../../../app/components/MockScene/scenes/activityRunSeed';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { useAppStore } from '../../../../../../store';
import { LogPane } from '../../../../central/log/LogPane';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const { navigate } = useAppStore.getState();
  seedActivityRunScene();
  useAppStore.setState({ navigate });
});

afterEach(cleanup);

const renderActivity = () =>
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <LogPane session={SESSION} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );

describe('the Activity spine as a quiet ledger', () => {
  const runHeads = (container: HTMLElement): ReadonlyArray<HTMLElement> =>
    Array.from(container.querySelectorAll<HTMLElement>('[data-spine-run]'));

  it('draws every run as one head with a ring, one state word and a time', () => {
    const { container } = renderActivity();
    const heads = runHeads(container);

    expect(heads.length).toBeGreaterThan(1);
    for (const head of heads) {
      expect(head.querySelectorAll('[data-spine-word]')).toHaveLength(1);
      expect(head.querySelector('[data-spine-ring]')).not.toBeNull();
      expect(
        head.querySelector('time, [data-spine-time]')?.textContent ?? head.textContent,
      ).toMatch(/\d{1,2}:\d{2}/);
    }
  });

  it('keeps every head a disclosure and puts its verbs outside it', () => {
    const { container } = renderActivity();

    for (const head of runHeads(container)) {
      const button = head.querySelector<HTMLElement>('[data-spine-head]');
      expect(button?.getAttribute('aria-expanded')).not.toBeNull();
      expect(button?.getAttribute('aria-controls')).not.toBeNull();
      expect(button?.querySelector('button')).toBeNull();
    }
  });
});

describe('every clickable control in Activity', () => {
  it('names where it goes, so none is a bare click target', () => {
    const { container } = renderActivity();
    const controls = Array.from(
      container.querySelectorAll<HTMLElement>('[data-spine-run] button, [data-spine-fact] button'),
    );

    expect(controls.length).toBeGreaterThan(3);
    for (const control of controls) {
      const name = control.getAttribute('aria-label') ?? control.textContent ?? '';
      expect(name.trim()).not.toBe('');
    }
  });
});
