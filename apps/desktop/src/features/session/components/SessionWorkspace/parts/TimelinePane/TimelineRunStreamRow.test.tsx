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

describe('the Activity feed as a quiet ledger', () => {
  const workRows = (container: HTMLElement): ReadonlyArray<HTMLElement> =>
    Array.from(
      container.querySelectorAll<HTMLElement>('[data-row-id^="run:"], [data-row-id^="agent:"]'),
    );

  it('draws every run and agent as one feed line with the same columns in the same order', () => {
    const { container } = renderActivity();
    const rows = workRows(container);

    expect(rows.length).toBeGreaterThan(1);
    for (const row of rows) {
      const columns = Array.from(
        row.querySelectorAll('[data-testid="activity-meta"] > [data-meta-column]'),
      ).map((cell) => cell.getAttribute('data-meta-column'));

      expect(
        row.querySelector('[data-testid="activity-row"]')?.getAttribute('data-activity-density'),
      ).toBe('feed');
      expect(columns).toEqual(['state', 'model', 'time']);
    }
  });

  it('keeps the cost off every row', () => {
    const { container } = renderActivity();

    expect(container.querySelector('[data-meta-column="cost"]')).toBeNull();
  });
});

describe('every clickable row in Activity', () => {
  it('names where it goes, so none is a bare click target', () => {
    const { container } = renderActivity();
    const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-row-id]'));
    const controls = rows.flatMap((row) =>
      Array.from(row.querySelectorAll<HTMLElement>('button[aria-description]')),
    );

    expect(controls.length).toBeGreaterThan(3);
    for (const control of controls) {
      expect(control.getAttribute('aria-description')).toMatch(/, Enter$/);
    }
  });
});
