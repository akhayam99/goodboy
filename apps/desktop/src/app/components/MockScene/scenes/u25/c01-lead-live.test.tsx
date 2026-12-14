// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../registry';
import { U25_C01_LEAD_LIVE_SCENES } from './c01-lead-live';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);
beforeEach(async () => {
  await resetStoryStore();
});
afterEach(() => {
  cleanup();
});

describe('lead live row scenes', () => {
  it('registers every state', () => {
    for (const [id, scene] of Object.entries(U25_C01_LEAD_LIVE_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(scene);
    }
  });

  it('shows each state with its own words and a clock', () => {
    const Scene = U25_C01_LEAD_LIVE_SCENES['lead-live-rows'];
    const { container } = render(<Scene />);

    screen.getByText('Deciding what to do next');
    screen.getByText('Thinking');
    screen.getByText('Reading export.ts');
    screen.getByText('Running pnpm test');
    screen.getByText('Waiting for Implementer and Reviewer · 1 of 10 done');
    expect(container.querySelectorAll('[data-auto-live-row]')).toHaveLength(5);
    expect(screen.getAllByText(/^\d+[hms]( \d+[ms])?$/).length).toBeGreaterThan(0);
  });

  it('announces each change politely', () => {
    const Scene = U25_C01_LEAD_LIVE_SCENES['lead-live-running'];
    const { container } = render(<Scene />);

    expect(container.querySelector('[data-auto-live-row]')?.getAttribute('aria-live')).toBe(
      'polite',
    );
  });

  it('says the waiting state quietly and the working states as live', () => {
    const Scene = U25_C01_LEAD_LIVE_SCENES['lead-live-waiting'];
    const { container } = render(<Scene />);

    expect(container.querySelector('[data-live-state="waiting"]')).not.toBeNull();
    expect(container.querySelector('[data-live-state="working"]')).toBeNull();
  });
});
