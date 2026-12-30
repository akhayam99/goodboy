// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { remembered } from '../../../../../../features/tracker-create/remembered/remembered';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { TASK_CREATE_SHEET_SCENES } from './sheet';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  remembered.clear();
});

afterEach(() => {
  cleanup();
});

describe('the task sheet scenes', () => {
  it.each([
    ['task-one-host', 'Draft by Claude, from this thread'],
    ['task-many-teams', 'Payments, ledger and refunds of every region outside the first launch'],
    ['task-no-host', 'Connect Linear, Jira, GitLab or GitHub to create a task.'],
    ['task-slow', 'Claude is writing…'],
    ['task-lost', 'Linear may have created this task'],
    ['task-known', 'This thread already has a task'],
    ['task-long-title', 'The title can have 250 characters. This one has 400.'],
    ['task-read-only', 'This Linear key can only read'],
    ['task-needs', 'ledger-core needs Area and Release'],
    ['task-failed', "Linear doesn't answer."],
    ['task-made', 'LED-12 is created'],
    ['task-made-nobody', 'Nobody was assigned.'],
    ['task-public', 'This repository is public.'],
    ['task-many-teams', 'Not every team is listed.'],
  ] as const)('draws the state of %s', async (id, text) => {
    const Scene = TASK_CREATE_SHEET_SCENES[id];
    render(<Scene />, { wrapper: ToastProvider });

    await screen.findByText(text, undefined, WAIT);
  });

  it('offers the four hosts and follows the one pressed', async () => {
    const Scene = TASK_CREATE_SHEET_SCENES['task-hosts'];
    render(<Scene />, { wrapper: ToastProvider });

    fireEvent.click(await screen.findByRole('tab', { name: /GitHub/ }, WAIT));

    await screen.findByRole('button', { name: 'Create in GitHub' }, WAIT);
    expect(screen.getAllByRole('tab')).toHaveLength(4);
  });
});
