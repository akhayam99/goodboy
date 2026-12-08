// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { PlannerTranscriptScene } from './PlannerTranscriptScene';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the plan document drawer scene', () => {
  it('opens the plan beside the transcript in the reader tier', async () => {
    render(
      <ToastProvider>
        <PlannerTranscriptScene />
      </ToastProvider>,
    );

    await screen.findByTestId('plan-drawer');
    expect(
      screen.getByRole('complementary', { name: 'Side panel' }).getAttribute('data-drawer-sizing'),
    ).toBe('reader');
    expect(screen.getByTestId('plan-row').textContent).toContain('Retry-safe webhook credits');
  });
});
